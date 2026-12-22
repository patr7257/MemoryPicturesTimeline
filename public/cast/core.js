// The TV page's logic: what is on screen, the slide timer, the end screen,
// take-over and closing. Pure: reduce(state, event) returns the next state and
// the effects for main.js to carry out. Message shapes mirror
// src/lib/cast/protocol.ts.
//
// A classic script, not a module, so an old Chromecast runs it: it puts
// CastTvCore on the global object (the test imports the file for that).
(function (root) {
  "use strict";

  var END_CLOSE_MS = 10 * 60 * 1000;
  var IDLE_CLOSE_MS = 30 * 60 * 1000;
  var EXPIRED_TEXT = "Open Memories on your phone to continue";

  function copy(source, changes) {
    return Object.assign({}, source, changes);
  }

  function init(userAgent, now) {
    return {
      userAgent: userAgent,
      lastNow: now,
      // Connected senders by id.
      senders: {},
      noPhoneSince: now,
      // Since when no show has been running (none, paused or pass over).
      idleSince: now,
      // The checked phone, its pass, and who it belongs to.
      active: null,
      pass: null,
      passExpiresAt: null,
      viewerKey: null,
      passOver: false,
      // A hello being checked, with the messages that came after it.
      pending: null,
      // What the phone last asked to see, and what was fetched for it.
      view: null,
      viewRequest: 0,
      content: null,
      show: null,
      requests: 0,
      lastSent: null,
      closed: false,
    };
  }

  function running(s) {
    return !!s.show && s.show.playing && !s.show.ended && !s.passOver;
  }

  function firstPhotoId(slide) {
    if (slide.kind === "photo") return slide.photo.id;
    return slide.screen.photos.length ? slide.screen.photos[0].id : null;
  }

  function slideTitle(slide) {
    return slide.kind === "photo" ? slide.photo.tripTitle : slide.screen.vacation.title;
  }

  function snapshot(s) {
    var show = null;
    if (s.show) {
      var slide = s.show.slides ? s.show.slides[s.show.index] : null;
      show = {
        kind: s.show.config.kind,
        index: s.show.index,
        count: s.show.slides ? s.show.slides.length : 0,
        photoId: slide ? firstPhotoId(slide) : null,
        title: slide ? slideTitle(slide) : "",
        playing: s.show.playing && !s.show.ended,
        ended: s.show.ended,
      };
    }
    return { view: s.view, show: show, passExpiresAt: s.passExpiresAt, userAgent: s.userAgent };
  }

  function sendState(s, effects, always) {
    if (!s.active || !s.senders[s.active]) return;
    var state = snapshot(s);
    var text = JSON.stringify(state);
    if (!always && text === s.lastSent) return;
    s.lastSent = text;
    effects.push({ type: "send", senderId: s.active, message: { v: 1, type: "state", state: state } });
  }

  function sendError(s, effects, senderId, code) {
    if (!senderId || !s.senders[senderId]) return;
    effects.push({ type: "send", senderId: senderId, message: { v: 1, type: "error", code: code } });
  }

  function fetchView(s, effects) {
    s.viewRequest = ++s.requests;
    effects.push({ type: "fetchView", requestId: s.viewRequest, view: s.view });
  }

  function fetchSlides(s, effects) {
    s.show = copy(s.show, { requestId: ++s.requests });
    effects.push({ type: "fetchSlides", requestId: s.show.requestId, show: s.show.config });
  }

  function expire(s, effects) {
    if (s.passOver || !s.pass) return;
    s.passOver = true;
    s.pass = null;
    s.passExpiresAt = null;
    // The slide is loaded again, with the next pass, before its timer runs.
    if (s.show) s.show = copy(s.show, { ready: false, visit: s.show.visit + 1 });
    sendError(s, effects, s.active, "pass_invalid");
  }

  // Puts a slide on screen; its timer starts when main.js reports it loaded.
  function goTo(s, index, direction) {
    s.show = copy(s.show, {
      index: index,
      direction: direction,
      ended: false,
      ready: false,
      elapsed: 0,
      visit: s.show.visit + 1,
    });
  }

  // The next slide that has not failed, or -1.
  function find(show, from, direction) {
    for (var i = from + direction; i >= 0 && i < show.slides.length; i += direction) {
      if (!show.failed[i]) return i;
    }
    return -1;
  }

  function end(s) {
    s.show = copy(s.show, { ended: true, ready: false, endedAt: s.lastNow });
  }

  function step(s, direction) {
    if (!s.show || !s.show.slides) return;
    if (s.show.ended) {
      if (direction === 1) return;
      var last = find(s.show, s.show.slides.length, -1);
      if (last >= 0) goTo(s, last, -1);
      return;
    }
    var next = find(s.show, s.show.index, direction);
    if (next >= 0) goTo(s, next, direction);
    else if (direction === 1) end(s);
  }

  function control(s, effects, action) {
    if (!s.show) return;
    if (action === "stop") {
      s.show = null;
      s.content = null;
      if (s.view) fetchView(s, effects);
    } else if (action === "pause" || action === "resume") {
      s.show = copy(s.show, { playing: action === "resume" });
    } else if (action === "next") {
      step(s, 1);
    } else if (action === "previous") {
      step(s, -1);
    } else if (action === "replay" && s.show.slides) {
      s.show = copy(s.show, { failed: {}, playing: true });
      goTo(s, 0, 1);
    }
  }

  // A message from the checked phone.
  function command(s, effects, message) {
    if (message.type === "show" && message.view) {
      s.view = message.view;
      if (!s.show && !s.passOver) fetchView(s, effects);
    } else if (message.type === "play" && message.show) {
      s.show = {
        config: message.show,
        slides: null,
        index: 0,
        direction: 1,
        visit: 0,
        ready: false,
        elapsed: 0,
        playing: true,
        ended: false,
        endedAt: 0,
        failed: {},
        requestId: 0,
      };
      if (!s.passOver) fetchSlides(s, effects);
    } else if (message.type === "control") {
      control(s, effects, message.action);
    }
  }

  function onMessage(s, effects, senderId, message) {
    if (!message || message.v !== 1) return false;
    s.senders = copy(s.senders);
    s.senders[senderId] = true;
    s.noPhoneSince = null;
    if (message.type === "hello") {
      var queue = s.pending && s.pending.senderId === senderId ? s.pending.queue : [];
      s.pending = { senderId: senderId, pass: message.pass, requestId: ++s.requests, queue: queue };
      effects.push({ type: "checkPass", requestId: s.pending.requestId, pass: message.pass });
      return false;
    }
    if (s.pending && s.pending.senderId === senderId) {
      s.pending = copy(s.pending, { queue: s.pending.queue.concat([message]) });
      return false;
    }
    if (senderId !== s.active) return false;
    command(s, effects, message);
    return message.type === "status";
  }

  function onMe(s, effects, event) {
    var pending = s.pending;
    if (!pending || event.requestId !== pending.requestId) return false;
    s.pending = null;
    if (event.status !== 200) {
      sendError(s, effects, pending.senderId, event.status === 401 ? "pass_invalid" : "load_failed");
      return false;
    }
    var other = s.viewerKey !== null && s.viewerKey !== event.viewerKey;
    var wasOver = s.passOver;
    if (other) {
      s.view = null;
      s.viewRequest = 0;
      s.content = null;
      s.show = null;
      effects.push({ type: "drop" });
    }
    if (s.active !== pending.senderId) s.lastSent = null;
    s.active = pending.senderId;
    s.pass = pending.pass;
    s.passExpiresAt = event.expiresAt;
    s.viewerKey = event.viewerKey;
    s.passOver = false;
    if (wasOver && !other) {
      if (s.show && !s.show.slides) fetchSlides(s, effects);
      else if (!s.show && s.view) fetchView(s, effects);
    }
    for (var i = 0; i < pending.queue.length; i++) command(s, effects, pending.queue[i]);
    return true;
  }

  function onSlides(s, effects, event) {
    if (!s.show || event.requestId !== s.show.requestId) return;
    if (event.status === 200 && event.slides && event.slides.length) {
      s.show = copy(s.show, { slides: event.slides });
      return;
    }
    s.show = null;
    var missing = event.status === 200 || event.status === 404;
    sendError(s, effects, s.active, missing ? "not_found" : "load_failed");
    if (s.view) fetchView(s, effects);
  }

  function onView(s, effects, event) {
    if (event.requestId !== s.viewRequest || !s.view) return;
    if (event.status === 200) s.content = { view: s.view, data: event.data };
    else sendError(s, effects, s.active, event.status === 404 ? "not_found" : "load_failed");
  }

  // A report about the slide on screen, not one that has already left it.
  function current(s, token) {
    return !!s.show && !!s.show.slides && !s.show.ended && token === tokenOf(s.show);
  }

  function tokenOf(show) {
    return show.requestId + ":" + show.visit;
  }

  function onFailed(s) {
    var failed = copy(s.show.failed);
    failed[s.show.index] = true;
    s.show = copy(s.show, { failed: failed });
    var direction = s.show.direction;
    var next = find(s.show, s.show.index, direction);
    // Stepping back onto nothing that loads: carry on forward instead.
    if (next < 0 && direction === -1) {
      direction = 1;
      next = find(s.show, s.show.index, direction);
    }
    if (next >= 0) goTo(s, next, direction);
    else end(s);
  }

  function onTick(s, effects) {
    if (s.passExpiresAt && s.lastNow >= Date.parse(s.passExpiresAt)) expire(s, effects);
    if (running(s) && s.show.ready && s.show.elapsed >= s.show.config.seconds * 1000) step(s, 1);
    if (s.noPhoneSince === null || running(s) || s.closed) return;
    var ended = !!s.show && s.show.ended && !s.passOver;
    var since = Math.max(s.noPhoneSince, ended ? s.show.endedAt : s.idleSince);
    if (s.lastNow - since >= (ended ? END_CLOSE_MS : IDLE_CLOSE_MS)) {
      s.closed = true;
      effects.push({ type: "close" });
    }
  }

  function reduce(state, event) {
    var s = copy(state);
    var effects = [];
    var wasRunning = running(s);

    // The time since the last event counts for the slide that was showing.
    if (wasRunning && s.show.ready) {
      s.show = copy(s.show, { elapsed: s.show.elapsed + Math.max(0, event.now - s.lastNow) });
    }
    s.lastNow = event.now;

    var asked = false;
    if (event.type === "message") {
      asked = onMessage(s, effects, event.senderId, event.message);
    } else if (event.type === "me") {
      asked = onMe(s, effects, event);
    } else if (event.type === "senderConnected" || event.type === "senderDisconnected") {
      s.senders = copy(s.senders);
      if (event.type === "senderConnected") s.senders[event.senderId] = true;
      else delete s.senders[event.senderId];
      if (Object.keys(s.senders).length) s.noPhoneSince = null;
      else if (s.noPhoneSince === null) s.noPhoneSince = event.now;
    } else if (event.type === "slides") {
      onSlides(s, effects, event);
    } else if (event.type === "view") {
      onView(s, effects, event);
    } else if (event.type === "unauthorized") {
      if (event.pass === s.pass) expire(s, effects);
    } else if (event.type === "slideReady") {
      if (current(s, event.token)) s.show = copy(s.show, { ready: true });
    } else if (event.type === "slideFailed") {
      if (current(s, event.token)) onFailed(s);
    } else if (event.type === "tick") {
      onTick(s, effects);
    }

    if (wasRunning && !running(s)) s.idleSince = event.now;
    sendState(s, effects, asked);
    return { state: s, effects: effects };
  }

  // What the page should show now.
  function screen(s) {
    if (s.passOver) return { name: "message", text: EXPIRED_TEXT };
    var show = s.show;
    if (show && show.ended) return { name: "end" };
    // The slides are still on their way: keep what is on the screen.
    if (show && !show.slides) return { name: "loading" };
    if (show) {
      var next = find(show, show.index, 1);
      return {
        name: "slide",
        token: tokenOf(show),
        index: show.index,
        slide: show.slides[show.index],
        next: next < 0 ? null : show.slides[next],
        showInfo: show.config.showInfo,
        showTripTitle: !(show.config.scope && show.config.scope.tripId),
      };
    }
    if (s.content) {
      return { name: s.content.view.kind, view: s.content.view, data: s.content.data };
    }
    return { name: "idle" };
  }

  var api = { init: init, reduce: reduce, screen: screen };
  root.CastTvCore = api;
})(typeof window !== "undefined" ? window : globalThis);
