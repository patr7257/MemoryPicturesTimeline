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
  var STILL_AWAKE_MS = 30 * 60 * 1000;
  var RETRY_FIRST_MS = 1000;
  var RETRY_MAX_MS = 30 * 1000;
  var EXPIRED_TEXT = "Open Vacation Timeline on your phone to continue";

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
      // When the phone last asked for something.
      commandAt: now,
      // The checked phone, its pass, and who it belongs to.
      active: null,
      pass: null,
      passExpiresAt: null,
      viewerKey: null,
      passOver: false,
      // The hellos being checked by sender, each with the messages after it.
      pending: {},
      // What the phone last asked to see, and what was fetched for it.
      view: null,
      viewRequest: 0,
      viewRetry: null,
      content: null,
      show: null,
      requests: 0,
      lastSent: null,
      closed: false,
      // The TV shows something else (another input, its screensaver, off).
      hidden: false,
      // The video that keeps the TV awake is playing.
      awake: false,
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
    return {
      view: s.view,
      show: show,
      passExpiresAt: s.passExpiresAt,
      userAgent: s.userAgent,
      hidden: s.hidden,
      awake: s.awake,
    };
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

  // The wait after a load that did not come through: 1 s, doubling to 30 s.
  function later(s, last) {
    var tries = last ? last.tries + 1 : 0;
    var wait = Math.min(RETRY_MAX_MS, RETRY_FIRST_MS * Math.pow(2, tries));
    return { tries: tries, at: s.lastNow + wait };
  }

  function due(s, retry) {
    return !!retry && s.lastNow >= retry.at;
  }

  // Under way again: not due until it has failed once more.
  function trying(retry) {
    return { tries: retry.tries, at: Infinity };
  }

  function fetchView(s, effects, retry) {
    s.viewRetry = retry || null;
    s.viewRequest = ++s.requests;
    effects.push({ type: "fetchView", requestId: s.viewRequest, view: s.view });
  }

  function fetchSlides(s, effects) {
    s.show = copy(s.show, { requestId: ++s.requests });
    effects.push({ type: "fetchSlides", requestId: s.show.requestId, show: s.show.config });
  }

  function expire(s, effects) {
    if (s.passOver || !s.pass) return;
    // A show that was running counts as idle from now, not from when it began.
    if (running(s)) s.idleSince = s.lastNow;
    s.passOver = true;
    s.pass = null;
    s.passExpiresAt = null;
    s.viewRetry = null;
    // The slide is loaded again, with the next pass, before its timer runs.
    if (s.show) s.show = copy(s.show, { ready: false, retry: null, visit: s.show.visit + 1 });
    sendError(s, effects, s.active, "pass_invalid");
  }

  // Puts a slide on screen; its timer starts when main.js reports it loaded.
  function goTo(s, index, direction) {
    s.show = copy(s.show, {
      index: index,
      direction: direction,
      ended: false,
      ready: false,
      retry: null,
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
    s.show = copy(s.show, { ended: true, ready: false, retry: null, endedAt: s.lastNow });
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
      if (s.view && !s.passOver) fetchView(s, effects);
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
    if (message.type !== "status") s.commandAt = s.lastNow;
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
        retry: null,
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
      var hello = {
        senderId: senderId,
        pass: message.pass,
        auto: message.auto !== false,
        requestId: ++s.requests,
        queue: s.pending[senderId] ? s.pending[senderId].queue : [],
      };
      s.pending = copy(s.pending);
      s.pending[senderId] = hello;
      effects.push({ type: "checkPass", requestId: hello.requestId, pass: hello.pass });
      return false;
    }
    // The active phone is obeyed at once, also while its next pass is checked.
    if (senderId !== s.active) {
      var waiting = s.pending[senderId];
      if (waiting) {
        s.pending = copy(s.pending);
        s.pending[senderId] = copy(waiting, { queue: waiting.queue.concat([message]) });
      } else {
        // With nobody using the TV there is no one to have taken over.
        sendError(s, effects, senderId, s.active ? "taken_over" : "pass_invalid");
      }
      return false;
    }
    command(s, effects, message);
    return message.type === "status";
  }

  function onMe(s, effects, event) {
    var pending = null;
    Object.keys(s.pending).forEach(function (id) {
      if (s.pending[id].requestId === event.requestId) pending = s.pending[id];
    });
    if (!pending) return false;
    s.pending = copy(s.pending);
    delete s.pending[pending.senderId];
    var renewal = pending.senderId === s.active;
    if (event.status !== 200) {
      if (event.status === 401) sendError(s, effects, pending.senderId, "pass_invalid");
      // A renewal that could not be checked: the old pass still works.
      else if (!renewal || s.passOver) sendError(s, effects, pending.senderId, "load_failed");
      return false;
    }
    var other = s.viewerKey !== null && s.viewerKey !== event.viewerKey;
    var wasOver = s.passOver;
    // Only someone who asks for it takes the TV from another person. The same
    // phone with another person signed in takes it from nobody.
    if (other && pending.auto && !renewal && (s.show || s.senders[s.active])) {
      sendError(s, effects, pending.senderId, "taken_over");
      return false;
    }
    if (other) {
      s.view = null;
      s.viewRequest = 0;
      s.viewRetry = null;
      s.content = null;
      s.show = null;
      effects.push({ type: "drop" });
    }
    if (!renewal) {
      sendError(s, effects, s.active, "taken_over");
      s.lastSent = null;
    }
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
      // The server may put its own seconds and notes in place of the phone's.
      s.show = copy(s.show, { slides: event.slides, retry: null, config: copy(s.show.config, event.settings || {}) });
      return;
    }
    // Asked for again with the next pass.
    if (s.passOver) return;
    if (event.status === 200 || event.status === 404) {
      s.show = null;
      sendError(s, effects, s.active, "not_found");
      if (s.view) fetchView(s, effects);
      return;
    }
    s.show = copy(s.show, { retry: later(s, s.show.retry) });
    if (!s.show.retry.tries) sendError(s, effects, s.active, "load_failed");
  }

  function onView(s, effects, event) {
    if (event.requestId !== s.viewRequest || !s.view) return;
    if (event.status === 200) {
      s.viewRetry = null;
      s.content = { view: s.view, data: event.data, requestId: event.requestId, visit: 0, retry: null };
    } else if (event.status === 404) {
      s.viewRetry = null;
      sendError(s, effects, s.active, "not_found");
    } else if (!s.passOver) {
      s.viewRetry = later(s, s.viewRetry);
      if (!s.viewRetry.tries) sendError(s, effects, s.active, "load_failed");
    }
  }

  // Names one attempt at putting a slide or a view on the screen.
  function tokenOf(shown) {
    return shown.requestId + ":" + shown.visit;
  }

  // A report about the slide on screen, not one that has already left it.
  function current(s, token) {
    return !!s.show && !!s.show.slides && !s.show.ended && token === tokenOf(s.show);
  }

  function currentView(s, token) {
    return !s.show && !!s.content && token === tokenOf(s.content);
  }

  // Only a slide that is gone is skipped. Anything else is a network that will
  // come back: the last slide stays up and this one is tried again.
  function onFailed(s, missing) {
    if (!missing) {
      s.show = copy(s.show, { retry: later(s, s.show.retry) });
      return;
    }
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

  function retryDue(s, effects) {
    if (s.show) {
      if (!due(s, s.show.retry)) return;
      s.show = copy(s.show, { retry: trying(s.show.retry) });
      if (s.show.slides) s.show = copy(s.show, { visit: s.show.visit + 1 });
      else fetchSlides(s, effects);
    } else if (due(s, s.viewRetry)) {
      fetchView(s, effects, trying(s.viewRetry));
    } else if (s.content && due(s, s.content.retry)) {
      s.content = copy(s.content, { visit: s.content.visit + 1, retry: trying(s.content.retry) });
    }
  }

  function onTick(s, effects) {
    if (s.passExpiresAt && s.lastNow >= Date.parse(s.passExpiresAt)) expire(s, effects);
    if (!s.passOver) retryDue(s, effects);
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
      if (current(s, event.token)) s.show = copy(s.show, { ready: true, retry: null });
      else if (currentView(s, event.token)) s.content = copy(s.content, { retry: null });
    } else if (event.type === "slideFailed") {
      if (current(s, event.token)) onFailed(s, event.missing);
      else if (currentView(s, event.token) && !event.missing) {
        s.content = copy(s.content, { retry: later(s, s.content.retry) });
      }
    } else if (event.type === "visibility") {
      s.hidden = !event.visible;
    } else if (event.type === "awake") {
      s.awake = event.on;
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
      return {
        name: s.content.view.kind,
        token: tokenOf(s.content),
        view: s.content.view,
        data: s.content.data,
      };
    }
    return { name: "idle" };
  }

  // Whether the TV must be kept from its screensaver: while photos are up or on
  // their way, not on the name, the end screen or the "open your phone" text. A
  // picture that stands still gives the TV its screensaver back after a while,
  // however long a forgotten phone or laptop stays connected.
  function awake(s) {
    if (s.closed || s.passOver) return false;
    if (running(s)) return true;
    if (s.lastNow - Math.max(s.commandAt, s.idleSince) >= STILL_AWAKE_MS) return false;
    return s.show ? !s.show.ended : !!s.content;
  }

  var api = { init: init, reduce: reduce, screen: screen, awake: awake };
  root.CastTvCore = api;
})(typeof window !== "undefined" ? window : globalThis);
