// Wires core.js to the Cast receiver SDK, the reads under /api/cast and the
// screen. A classic script with old syntax on purpose (old Chromecasts).
(function () {
  "use strict";

  var NAMESPACE = "urn:x-cast:dk.patrickrobel.memories";
  var FADE_MS = 900;
  var TICK_MS = 250;
  var TIMEOUT_MS = 20000;
  var MAX_TILES = 15;
  var AWAKE_URL = "/cast/awake.mp4";
  var AWAKE_RETRY_MS = 15000;
  var AWAKE_STALL_MS = 30000;

  var core = window.CastTvCore;
  var framework = window.cast.framework;
  var context = framework.CastReceiverContext.getInstance();
  var player = context.getPlayerManager();
  var stage = document.getElementById("stage");
  var state = core.init(navigator.userAgent, Date.now());

  // ---- The loop: events in, effects out. ----

  function dispatch(event) {
    event.now = Date.now();
    var out = core.reduce(state, event);
    state = out.state;
    out.effects.forEach(run);
    render();
    keepAwake();
  }

  function run(effect) {
    if (effect.type === "send") {
      try {
        context.sendCustomMessage(NAMESPACE, effect.senderId, effect.message);
      } catch (error) {
        // The phone has just left: nothing to tell it.
      }
    } else if (effect.type === "checkPass") {
      checkPass(effect);
    } else if (effect.type === "fetchView") {
      fetchView(effect);
    } else if (effect.type === "fetchSlides") {
      fetchSlides(effect);
    } else if (effect.type === "drop") {
      drop();
    } else if (effect.type === "close") {
      context.stop();
    }
  }

  // ---- Reads. The pass goes in the header, never in a URL. ----

  // Resolves to { status, body }; status 0 when nothing came back.
  function request(path, pass, asBlob) {
    var reply = fetch(path, { headers: { Authorization: "Bearer " + pass }, cache: "no-store" })
      .then(function (response) {
        if (!response.ok) return { status: response.status };
        return (asBlob ? response.blob() : response.json()).then(function (body) {
          return { status: 200, body: body };
        });
      })
      .catch(function () {
        return { status: 0 };
      });
    var late = new Promise(function (resolve) {
      setTimeout(function () {
        resolve({ status: 0 });
      }, TIMEOUT_MS);
    });
    return Promise.race([reply, late]);
  }

  // A read of content: a 401 means the pass is over.
  function read(path, asBlob) {
    var pass = state.pass;
    return request(path, pass, asBlob).then(function (result) {
      if (result.status === 401) dispatch({ type: "unauthorized", pass: pass });
      return result;
    });
  }

  function checkPass(effect) {
    request("/api/cast/me", effect.pass).then(function (result) {
      var body = result.body || {};
      dispatch({
        type: "me",
        requestId: effect.requestId,
        status: result.status,
        viewerKey: body.viewerKey,
        expiresAt: body.expiresAt,
      });
    });
  }

  function fetchView(effect) {
    var view = effect.view;
    var path;
    if (view.kind === "timeline") {
      var ids = [view.prevId, view.tripId, view.nextId].filter(Boolean);
      path = "/api/cast/trips?ids=" + ids.map(encodeURIComponent).join(",");
    } else if (view.kind === "vacation") {
      path = "/api/cast/trips/" + encodeURIComponent(view.tripId);
    } else {
      path = "/api/cast/photos/" + encodeURIComponent(view.photoId);
    }
    read(path).then(function (result) {
      var status = result.status;
      var data = result.body;
      if (status === 200 && view.kind === "timeline") {
        var byId = {};
        data.trips.forEach(function (trip) {
          byId[trip.id] = trip;
        });
        data = { current: byId[view.tripId], prev: byId[view.prevId], next: byId[view.nextId] };
        if (!data.current) status = 404;
      }
      dispatch({ type: "view", requestId: effect.requestId, status: status, data: data });
    });
  }

  function fetchSlides(effect) {
    var show = effect.show;
    var query = [
      "kind=" + encodeURIComponent(show.kind),
      "order=" + encodeURIComponent(show.order),
      "vacationShow=" + encodeURIComponent(show.vacationShow),
      "seed=" + encodeURIComponent(show.seed),
      show.scope.tripId
        ? "tripId=" + encodeURIComponent(show.scope.tripId)
        : "personIds=" + show.scope.personIds.map(encodeURIComponent).join(","),
    ];
    if (show.scope.familyId) query.push("familyId=" + encodeURIComponent(show.scope.familyId));
    if (show.scope.match) query.push("match=" + encodeURIComponent(show.scope.match));
    read("/api/cast/slideshow?" + query.join("&")).then(function (result) {
      dispatch({
        type: "slides",
        requestId: effect.requestId,
        status: result.status,
        slides: result.body && result.body.slides,
        settings: result.body && result.body.settings,
      });
    });
  }

  // ---- Images: fetched with the pass, shown as blob URLs. ----

  var images = {};

  // Resolves to { url }, or without one: { missing } is true when the image is
  // gone, false when it may well come through later.
  function image(key) {
    var entry = images[key];
    if (entry) return entry.promise;
    entry = images[key] = { url: null, dead: false };
    entry.promise = read("/api/cast/img/" + key, true).then(function (result) {
      if (result.status !== 200 || entry.dead) {
        if (images[key] === entry) delete images[key];
        return { url: null, missing: result.status === 404 };
      }
      entry.url = URL.createObjectURL(result.body);
      return { url: entry.url, missing: false };
    });
    return entry.promise;
  }

  function imageKey(id, size) {
    return encodeURIComponent(id) + "/" + size;
  }

  function release(key) {
    var entry = images[key];
    if (!entry) return;
    entry.dead = true;
    if (entry.url) URL.revokeObjectURL(entry.url);
    delete images[key];
  }

  // Releases every image that is neither on the screen nor preloaded.
  function prune() {
    var keep = {};
    Array.prototype.forEach.call(stage.children, function (layer) {
      layer.keys.forEach(function (key) {
        keep[key] = true;
      });
    });
    preload.forEach(function (key) {
      keep[key] = true;
    });
    Object.keys(images).forEach(function (key) {
      if (!keep[key]) release(key);
    });
  }

  // ---- Screens. Text is only ever set as text. ----

  function el(parent, tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    if (parent) parent.appendChild(node);
    return node;
  }

  function newLayer(className) {
    var layer = el(null, "div", "layer " + (className || ""));
    layer.keys = [];
    layer.loads = [];
    // The loads that count: photos, not the blurred copies behind them.
    layer.photos = [];
    return layer;
  }

  // An <img> in the layer; the layer waits for it. Its load resolves to "shown",
  // "missing" (gone or broken for good) or "stuck" (worth another try).
  function picture(layer, parent, id, size, className) {
    var key = imageKey(id, size);
    var img = el(parent, "img", className);
    img.alt = "";
    layer.keys.push(key);
    var load = image(key).then(function (got) {
      return new Promise(function (resolve) {
        function failed(result) {
          if (img.parentNode) img.parentNode.removeChild(img);
          resolve(result);
        }
        if (!got.url) return failed(got.missing ? "missing" : "stuck");
        img.onload = function () {
          resolve("shown");
        };
        img.onerror = function () {
          failed("missing");
        };
        img.src = got.url;
      });
    });
    layer.loads.push(load);
    if (className === "photo") layer.photos.push(load);
  }

  // A tile that stays a plain box when its photo cannot load.
  function tile(layer, parent, id, size, box) {
    var node = el(parent, "div", "tile");
    node.style.left = box[0] + "%";
    node.style.top = box[1] + "%";
    node.style.width = box[2] + "%";
    node.style.height = box[3] + "%";
    el(node, "div", "missing");
    if (size > 400) picture(layer, node, id, 400, "backdrop");
    picture(layer, node, id, size, "photo");
  }

  // Where 1 to 4 photos sit, as the app's vacation slideshow lays them out.
  function slideBoxes(count) {
    if (count <= 1) return [[0, 0, 100, 100]];
    if (count === 2) return [[0, 0, 49.5, 100], [50.5, 0, 49.5, 100]];
    var boxes = [[0, 0, 49.5, 49], [50.5, 0, 49.5, 49], [0, 51, 49.5, 49], [50.5, 51, 49.5, 49]];
    if (count === 3) boxes[2] = [25.25, 51, 49.5, 49];
    return boxes;
  }

  function header(safe, title, sub) {
    var head = el(safe, "div", "head");
    el(head, "h1", "title hand one-line", title);
    el(head, "p", "sub one-line", sub);
  }

  function joined(parts) {
    return parts.filter(Boolean).join(" · ");
  }

  function infoStrip(layer, photo, showTripTitle, showNotes) {
    var caption = showNotes && photo.caption ? photo.caption.trim() : "";
    var comments = showNotes ? photo.comments.slice(0, 2) : [];
    if (!photo.line && !caption && !comments.length && !showTripTitle) return;
    var strip = el(layer, "div", "strip");
    if (showTripTitle) el(strip, "p", "trip one-line", photo.tripTitle);
    if (photo.line) el(strip, "p", "line hand", photo.line);
    if (caption) el(strip, "p", "caption", caption);
    comments.forEach(function (comment) {
      el(strip, "p", "comment one-line", comment.authorName + ": " + comment.body);
    });
  }

  // One photo full screen.
  function fullPhoto(layer, photo) {
    picture(layer, layer, photo.id, 400, "backdrop");
    picture(layer, el(layer, "div", "safe"), photo.id, 1200, "photo");
  }

  function card(layer, parent, trip, role) {
    var main = role === "main";
    var node = el(parent, "div", "card " + role);
    var cover = el(node, "div", "cover");
    el(cover, "div", "missing");
    if (trip.coverPhotoId) picture(layer, cover, trip.coverPhotoId, main ? 1200 : 400, "photo");
    var text = el(node, "div", "text");
    el(text, "h2", "title hand one-line", trip.title);
    el(text, "p", "sub one-line", trip.dates);
    if (main) {
      el(text, "p", "sub one-line", trip.place);
      el(text, "p", "sub one-line", trip.people.join(", "));
      el(node, "div", "tape");
    }
  }

  // Builds a screen as a layer.
  function build(screen) {
    var layer;
    var safe;
    if (screen.name === "idle" || screen.name === "message") {
      layer = newLayer();
      if (screen.name === "idle") el(layer, "div", "name hand", "Vacation Timeline");
      else el(layer, "div", "message", screen.text);
    } else if (screen.name === "end") {
      layer = newLayer("dark");
      el(layer, "div", "message hand", "The end");
    } else if (screen.name === "timeline") {
      layer = newLayer();
      safe = el(layer, "div", "safe");
      if (screen.data.prev) card(layer, safe, screen.data.prev, "side prev");
      card(layer, safe, screen.data.current, "main");
      if (screen.data.next) card(layer, safe, screen.data.next, "side next");
    } else if (screen.name === "vacation") {
      layer = newLayer();
      safe = el(layer, "div", "safe");
      var trip = screen.data.trip;
      var shown = screen.data.photos.slice(0, MAX_TILES);
      var more = screen.data.photos.length - shown.length;
      header(safe, trip.title, joined([trip.dates, trip.place, trip.people.join(", ")]));
      if (more > 0) el(safe, "p", "part sub", "+ " + more + " more");
      var tiles = el(safe, "div", "tiles");
      var columns = Math.min(5, Math.ceil(Math.sqrt(shown.length * 1.6)));
      var rows = Math.ceil(shown.length / columns);
      shown.forEach(function (photo, i) {
        tile(layer, tiles, photo.id, 400, [
          (i % columns) * (100 / columns) + 0.4,
          Math.floor(i / columns) * (100 / rows) + 0.7,
          100 / columns - 0.8,
          100 / rows - 1.4,
        ]);
      });
    } else if (screen.name === "photo") {
      layer = newLayer("dark");
      fullPhoto(layer, screen.data.photo);
      infoStrip(layer, screen.data.photo, false, screen.view.showInfo);
    } else if (screen.slide.kind === "photo") {
      layer = newLayer("dark");
      fullPhoto(layer, screen.slide.photo);
      if (screen.showInfo) infoStrip(layer, screen.slide.photo, screen.showTripTitle, true);
    } else {
      var slide = screen.slide.screen;
      var note = slide.vacation.note ? slide.vacation.note.trim() : "";
      layer = newLayer("dark");
      safe = el(layer, "div", "safe" + (note ? " with-note" : ""));
      header(safe, slide.vacation.title, joined([screen.slide.dates, slide.vacation.locationName]));
      if (slide.parts > 1) el(safe, "p", "part sub", slide.part + " of " + slide.parts);
      var grid = el(safe, "div", "tiles");
      var boxes = slideBoxes(slide.photos.length);
      slide.photos.forEach(function (item, i) {
        tile(layer, grid, item.id, 1200, boxes[i]);
      });
      if (note) el(el(safe, "div", "note"), "p", "", note);
    }
    return layer;
  }

  // ---- A screen fades in over the last one once it has loaded. ----

  var shownKey = null;
  var incoming = null;
  var preload = [];

  function remove(layer) {
    if (layer.parentNode) stage.removeChild(layer);
  }

  function preloadKeys(next) {
    if (!next) return [];
    var photos = next.kind === "photo" ? [next.photo] : next.screen.photos;
    var keys = [];
    photos.forEach(function (photo) {
      keys.push(imageKey(photo.id, 400), imageKey(photo.id, 1200));
    });
    return keys;
  }

  function render() {
    var screen = core.screen(state);
    if (screen.name === "loading") return;
    // Runs on every tick, so never by comparing what is in the screen.
    var key = screen.name + " " + (screen.token || screen.text || "");
    if (key === shownKey) return;
    shownKey = key;
    // A screen still loading never gets shown.
    if (incoming) remove(incoming);
    preload = preloadKeys(screen.next);
    var layer = build(screen);
    incoming = layer;
    stage.appendChild(layer);
    preload.forEach(image);
    prune();
    Promise.all([Promise.all(layer.photos), Promise.all(layer.loads)]).then(function (results) {
      if (incoming !== layer) return;
      incoming = null;
      var stuck = results[0].indexOf("stuck") >= 0;
      var some = results[0].indexOf("shown") >= 0;
      // A slide waits until all of it can be had; a view shows what it has.
      if (screen.name === "slide" ? stuck || !some : stuck && !some) {
        // The last screen stays up. core.js skips this one or tries it again.
        remove(layer);
        dispatch({ type: "slideFailed", token: screen.token, missing: !stuck });
        return;
      }
      // Reading a size makes the browser start the fade from transparent.
      void layer.offsetWidth;
      layer.className += " on";
      setTimeout(function () {
        // Unless a newer screen has arrived, everything underneath goes.
        while (layer.parentNode && stage.firstChild !== layer) remove(stage.firstChild);
        prune();
      }, FADE_MS);
      if (stuck) dispatch({ type: "slideFailed", token: screen.token, missing: false });
      else if (screen.token) dispatch({ type: "slideReady", token: screen.token });
    });
  }

  // Another person has taken over: nothing of the last one stays, not even fading.
  function drop() {
    while (stage.firstChild) remove(stage.firstChild);
    Object.keys(images).forEach(release);
    preload = [];
    incoming = null;
    shownKey = null;
  }

  // ---- Keeping the TV awake. ----

  // A Google TV starts its screensaver after about 10 minutes without media,
  // also over a running Cast page (disableIdleTimeout does not stop that:
  // https://issuetracker.google.com/issues/282046056). So a black, silent video
  // plays as real Cast media under the photos. Checked on every tick, because a
  // TV remote or Google Home can pause it. While the TV shows something else the
  // SDK pauses it, and it stays so. It must never disturb the show.
  var awakeRetryAt = 0;
  var stalledSince = null;

  function keepAwake() {
    try {
      var PlayerState = framework.messages.PlayerState;
      var now = player.getPlayerState();
      if (now !== PlayerState.BUFFERING) stalledSince = null;
      else if (stalledSince === null) stalledSince = state.lastNow;
      var on =
        now === PlayerState.PLAYING ||
        (stalledSince !== null && state.lastNow - stalledSince < AWAKE_STALL_MS);
      // While hidden the phone keeps being told how it was when the TV left.
      if (on !== state.awake && !state.hidden) {
        // Comes back here with the two the same.
        dispatch({ type: "awake", on: on });
        return;
      }
      var wanted = core.awake(state);
      if (wanted ? on || state.hidden : now === PlayerState.IDLE) return;
      if (state.lastNow < awakeRetryAt) return;
      awakeRetryAt = state.lastNow + AWAKE_RETRY_MS;
      if (!wanted) player.stop();
      else if (now === PlayerState.PAUSED) player.play();
      else loadAwake();
    } catch (error) {
      // The photos go on without it.
    }
  }

  function loadAwake() {
    var load = new framework.messages.LoadRequestData();
    load.requestId = 0;
    load.autoplay = true;
    load.media = new framework.messages.MediaInformation();
    load.media.contentId = location.origin + AWAKE_URL;
    load.media.contentType = "video/mp4";
    load.media.streamType = framework.messages.StreamType.BUFFERED;
    load.media.metadata = new framework.messages.GenericMediaMetadata();
    load.media.metadata.title = "Vacation Timeline";
    player.load(load).catch(function () {
      // Tried again after AWAKE_RETRY_MS.
    });
  }

  // ---- The Cast SDK. ----

  context.addCustomMessageListener(NAMESPACE, function (event) {
    var message = event.data;
    if (typeof message === "string") {
      try {
        message = JSON.parse(message);
      } catch (error) {
        return;
      }
    }
    dispatch({ type: "message", senderId: event.senderId, message: message });
  });
  context.addEventListener(framework.system.EventType.SENDER_CONNECTED, function (event) {
    dispatch({ type: "senderConnected", senderId: event.senderId });
  });
  context.addEventListener(framework.system.EventType.SENDER_DISCONNECTED, function (event) {
    dispatch({ type: "senderDisconnected", senderId: event.senderId });
  });

  context.addEventListener(framework.system.EventType.VISIBILITY_CHANGED, function (event) {
    dispatch({ type: "visibility", visible: event.isVisible });
  });

  var options = new framework.CastReceiverOptions();
  options.mediaElement = document.getElementById("awake");
  // No pause or seek buttons on other devices for a video nobody sees.
  options.supportedCommands = framework.messages.Command.STREAM_VOLUME;
  // Between shows no media plays, so Google would close the page as idle:
  // core.js has the limits instead.
  options.disableIdleTimeout = true;
  options.customNamespaces = {};
  options.customNamespaces[NAMESPACE] = framework.system.MessageType.JSON;
  context.start(options);

  render();
  setInterval(function () {
    dispatch({ type: "tick" });
  }, TICK_MS);
})();
