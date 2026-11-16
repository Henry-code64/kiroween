/* Study Slime Pomodoro: pure logic (no DOM, no clocks, no camera). */
(function (root) {
  "use strict";

  const CONFIDENCE_THRESHOLD = 0.7;
  const DISTRACTION_LIMIT_MS = 120000;
  const DEFAULT_DURATION_MIN = 25;
  const MIN_DURATION_MIN = 1;
  const MAX_DURATION_MIN = 120;
  const DISTRACTED_CLASS = "distracted";
  const STUDY_CLASSES = ["study 1", "thinking", "thinking 2", "study left hand", "think left hand"];
  const SLIME_ANIM = {
    idle: "slime animation copy/idle_smile.gif",
    angry: "slime animation copy/smile_to_angry.gif",
    sad: "slime animation copy/smile_to_angry_frown.gif",
    reward: "slime animation copy/smile_to_happy_closed.gif",
  };
  const ACCESSORIES = [
    { id: "headphone", name: "Headphones", src: "Slime customisation/Headphone.png" },
    { id: "hat", name: "Hat", src: "Slime customisation/hat.png" },
    { id: "love", name: "Love", src: "Slime customisation/love.png" },
  ];
  const STORAGE_KEY = "studySlime.accessories.v1";

  /** Seconds -> zero-padded "MM:SS". */
  function formatTime(totalSeconds) {
    const s = Math.max(0, Math.floor(Number(totalSeconds) || 0));
    const mm = String(Math.floor(s / 60)).padStart(2, "0");
    const ss = String(s % 60).padStart(2, "0");
    return mm + ":" + ss;
  }

  /** Accepts only whole numbers 1..120, as a number or a digit string. */
  function validateDuration(raw) {
    const error = "Enter a whole number of minutes from 1 to 120";
    let n;
    if (typeof raw === "number") {
      n = raw;
    } else if (typeof raw === "string" && /^\d+$/.test(raw.trim())) {
      n = Number(raw.trim());
    } else {
      return { ok: false, error };
    }
    if (!Number.isInteger(n) || n < MIN_DURATION_MIN || n > MAX_DURATION_MIN) {
      return { ok: false, error };
    }
    return { ok: true, minutes: n };
  }

  /** Highest-probability class if >= threshold, else prevClass. */
  function acceptDetection(prevClass, predictions) {
    const prev = prevClass === undefined ? null : prevClass;
    if (!Array.isArray(predictions) || predictions.length === 0) return prev;
    let best = predictions[0];
    for (let i = 1; i < predictions.length; i++) {
      if (predictions[i].probability > best.probability) best = predictions[i];
    }
    if (best.probability >= CONFIDENCE_THRESHOLD) {
      return String(best.className).trim();
    }
    return prev;
  }

  function slimeAnimationFor(slimeState) {
    return SLIME_ANIM[slimeState];
  }

  function counterText(collection) {
    return collection.length + " / " + ACCESSORIES.length;
  }

  function createState(durationMin, collection) {
    const v = validateDuration(durationMin);
    const minutes = v.ok ? v.minutes : DEFAULT_DURATION_MIN;
    return {
      durationMin: minutes,
      status: "idle",
      remainingMs: minutes * 60000,
      sessionDurationMin: minutes,
      detectedClass: null,
      cameraLive: true,
      distractionMs: 0,
      slime: "idle",
      collection: Array.isArray(collection) ? collection.slice() : [],
    };
  }

  /** Starts a session from idle, completed, or ended. Ignored otherwise. */
  function startSession(state) {
    if (state.status !== "idle" && state.status !== "completed" && state.status !== "ended") {
      return state;
    }
    return Object.assign({}, state, {
      status: "running",
      remainingMs: state.durationMin * 60000,
      sessionDurationMin: state.durationMin,
      distractionMs: 0,
      slime: "idle",
    });
  }

  /** Completes the session: remaining 0, reward slime, distractionMs frozen. */
  function completeSession(state) {
    return Object.assign({}, state, { status: "completed", remainingMs: 0, slime: "reward" });
  }

  /** Advances a running session by dtMs. No-op in any other status. */
  function tick(state, dtMs) {
    if (state.status !== "running") return state;
    const dt = Number(dtMs);
    if (!(dt > 0) || !isFinite(dt)) return state;
    const elapsed = Math.min(dt, state.remainingMs);
    const remainingMs = state.remainingMs - elapsed;
    const accumulate = state.cameraLive && state.detectedClass === DISTRACTED_CLASS;
    const distractionMs = accumulate ? state.distractionMs + elapsed : state.distractionMs;
    const next = Object.assign({}, state, { remainingMs, distractionMs });
    if (remainingMs <= 0) return completeSession(next);
    if (distractionMs > DISTRACTION_LIMIT_MS) next.slime = "angry";
    return next;
  }

  /** Stores the class; a Study_Class during a running session clears distraction and anger. */
  function setDetectedClass(state, cls) {
    const detectedClass = cls === undefined || cls === null ? null : String(cls).trim();
    const next = Object.assign({}, state, { detectedClass });
    if (state.status === "running" && STUDY_CLASSES.indexOf(detectedClass) !== -1) {
      next.distractionMs = 0;
      if (state.slime === "angry" || state.slime === "idle") next.slime = "idle";
    }
    return next;
  }

  /** Freezes or resumes distraction accumulation. No delay or debounce on resume. */
  function setCameraLive(state, live) {
    return Object.assign({}, state, { cameraLive: !!live });
  }

  /** Sets the duration for the next session. A session in progress is unaffected. */
  function setDuration(state, raw) {
    const v = validateDuration(raw);
    if (!v.ok) return { state, error: v.error };
    const next = Object.assign({}, state, { durationMin: v.minutes });
    if (state.status === "idle" || state.status === "ended") {
      next.remainingMs = v.minutes * 60000;
      next.sessionDurationMin = v.minutes;
    }
    return { state: next };
  }

  /** Opens the end-session confirmation. Valid only while running. */
  function requestEnd(state) {
    if (state.status !== "running") return state;
    return Object.assign({}, state, { status: "confirming" });
  }

  /** Dismisses the confirmation and resumes with the same remaining time. */
  function cancelEnd(state) {
    if (state.status !== "confirming") return state;
    return Object.assign({}, state, { status: "running" });
  }

  /** Ends the session early: resets timer and distraction, slime sad, collection kept. */
  function confirmEnd(state) {
    if (state.status !== "confirming") return state;
    return Object.assign({}, state, {
      status: "ended",
      remainingMs: state.durationMin * 60000,
      sessionDurationMin: state.durationMin,
      distractionMs: 0,
      slime: "sad",
    });
  }

  /** Returns the slime to idle when the finished one-shot animation is the current one. */
  function animationFinished(state, which) {
    if ((state.slime === "sad" || state.slime === "reward") && state.slime === which) {
      return Object.assign({}, state, { slime: "idle" });
    }
    return state;
  }

  function isKnownId(id) {
    return typeof id === "string" && ACCESSORIES.some((a) => a.id === id);
  }
  /** Uniformly picks a locked accessory id via Math.floor(rng()*N); null if none are locked. */
  function pickReward(collection, rng) {
    const owned = Array.isArray(collection) ? collection : [];
    const locked = ACCESSORIES.filter((a) => owned.indexOf(a.id) === -1);
    if (locked.length === 0) return null;
    const r = typeof rng === "function" ? Number(rng()) : Math.random();
    let idx = Math.floor((isFinite(r) ? r : 0) * locked.length);
    idx = Math.min(Math.max(idx, 0), locked.length - 1);
    return locked[idx].id;
  }
  /** Returns a new collection with id appended if it is a known id and absent. */
  function applyReward(collection, id) {
    const base = Array.isArray(collection) ? collection.slice() : [];
    if (isKnownId(id) && base.indexOf(id) === -1) base.push(id);
    return base;
  }
  function serializeCollection(collection) {
    return JSON.stringify(Array.isArray(collection) ? collection : []);
  }
  /** Parses stored JSON; any invalid input (null, bad JSON, non-array, unknown id, duplicate) gives []. */
  function parseCollection(raw) {
    try {
      if (typeof raw !== "string") return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      const seen = new Set();
      for (const id of parsed) {
        if (!isKnownId(id) || seen.has(id)) return [];
        seen.add(id);
      }
      return parsed.slice();
    } catch (e) {
      return [];
    }
  }
  const api = {
    CONFIDENCE_THRESHOLD,
    DISTRACTION_LIMIT_MS,
    DEFAULT_DURATION_MIN,
    MIN_DURATION_MIN,
    MAX_DURATION_MIN,
    DISTRACTED_CLASS,
    STUDY_CLASSES,
    SLIME_ANIM,
    ACCESSORIES,
    STORAGE_KEY,
    formatTime,
    validateDuration,
    acceptDetection,
    slimeAnimationFor,
    counterText,
    createState,
    startSession,
    tick,
    completeSession,
    setDetectedClass,
    setCameraLive,
    setDuration,
    requestEnd,
    cancelEnd,
    confirmEnd,
    animationFinished,
    pickReward,
    applyReward,
    serializeCollection,
    parseCollection,
  };

  if (typeof window !== "undefined") window.SlimeLogic = Object.assign(window.SlimeLogic || {}, api);
  if (typeof module !== "undefined" && module.exports) {
    module.exports = Object.assign(module.exports, api);
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
