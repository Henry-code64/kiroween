/* Study Slime Pomodoro: pure logic (no DOM, no clocks, no camera). */
(function (root) {
  "use strict";

  const CONFIDENCE_THRESHOLD = 0.7;
  const DISTRACTION_LIMIT_MS = 120000;
  const DEFAULT_DURATION_MIN = 25;
  const MIN_DURATION_MIN = 1;
  const MAX_DURATION_MIN = 120;
  const DISTRACTED_CLASS = "distracted";
  // Pomodoro breaks. Every LONG_BREAK_EVERY-th completed focus session is
  // followed by a long break; the others by a short break.
  const DEFAULT_SHORT_BREAK_MIN = 5;
  const DEFAULT_LONG_BREAK_MIN = 15;
  const MIN_BREAK_MIN = 1;
  const MAX_BREAK_MIN = 60;
  const LONG_BREAK_EVERY = 4;
  const BREAKS_STORAGE_KEY = "studySlime.breaks.v1";
  const STUDY_CLASSES = ["study 1", "thinking", "thinking 2", "study left hand", "think left hand"];
  // Layered PNGs in "slime asset/". Every part has frame 1 and frame 2; all
  // layers drawn together always use the same frame number.
  const ASSET_DIR = "slime asset/";
  const FRAMES = [1, 2];
  const IDLE_EYES = ["neutral", "closed happy"];
  const ANGRY_MOUTHS = ["down", "closed"];
  const GIFT_MOUTHS = ["smile", "closed"];
  const SLIME_STATES = ["idle", "angry", "sad", "reward"];
  // Accessories are drawn in this order (headphone under hat under sprout).
  const ACCESSORIES = [
    { id: "headphone", name: "Headphones", file: "headphone" },
    { id: "hat", name: "Hat", file: "hat" },
    { id: "sprout", name: "Sprout", file: "sprout" },
  ];
  // Ids saved by earlier versions, mapped to their current id.
  const LEGACY_IDS = { love: "sprout" };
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

  function otherFrame(frame) {
    return frame === 1 ? 2 : 1;
  }

  function partPath(part, frame) {
    const f = frame === 2 ? 2 : 1;
    // body and hold are .png; every other part is .PNG.
    const ext = part === "body" || part === "hold" ? ".png" : ".PNG";
    return ASSET_DIR + part + " " + f + ext;
  }

  function accessoryPath(id, frame) {
    const a = ACCESSORIES.find((x) => x.id === id);
    if (!a) return null;
    return ASSET_DIR + "accessories/" + a.file + " " + (frame === 2 ? 2 : 1) + ".PNG";
  }

  /**
   * Image paths to stack, bottom to top, for one frame of an expression.
   * variant: { idleEye: "neutral"|"closed happy", angryMouth: "down"|"closed",
   *            giftMouth: "smile"|"closed" }.
   * Order: body/hold, eye, eyebrow, mouth, accessories, gift (gift always over hold).
   */
  function slimeLayers(slimeState, frame, variant, collection) {
    const v = variant || {};
    const pick = (value, allowed) => (allowed.indexOf(value) !== -1 ? value : allowed[0]);
    let parts;
    if (slimeState === "angry") {
      parts = ["body", "eye neutral", "eyebrow frown", "mouth " + pick(v.angryMouth, ANGRY_MOUTHS)];
    } else if (slimeState === "sad") {
      parts = ["body", "eye cry", "mouth down"];
    } else if (slimeState === "reward") {
      parts = ["hold", "eye closed happy", "mouth " + pick(v.giftMouth, GIFT_MOUTHS)];
    } else {
      parts = ["body", "eye " + pick(v.idleEye, IDLE_EYES), "mouth smile"];
    }
    const layers = parts.map((part) => partPath(part, frame));
    const owned = Array.isArray(collection) ? collection : [];
    ACCESSORIES.forEach((a) => {
      if (owned.indexOf(a.id) !== -1) layers.push(accessoryPath(a.id, frame));
    });
    if (slimeState === "reward") layers.push(partPath("gift", frame));
    return layers;
  }

  /** Every image path the slime can use, for preloading. */
  function allSlimeAssetPaths() {
    const parts = [
      "body", "hold", "gift",
      "eye neutral", "eye closed happy", "eye cry", "eyebrow frown",
      "mouth smile", "mouth down", "mouth closed",
    ];
    const paths = [];
    FRAMES.forEach((f) => {
      parts.forEach((part) => paths.push(partPath(part, f)));
      ACCESSORIES.forEach((a) => paths.push(accessoryPath(a.id, f)));
    });
    return paths;
  }

  function counterText(collection) {
    return collection.length + " / " + ACCESSORIES.length;
  }

  /** Accepts only whole numbers 1..60 for a break length, as a number or a digit string. */
  function validateBreak(raw) {
    const error = "Enter a whole number of minutes from " + MIN_BREAK_MIN + " to " + MAX_BREAK_MIN;
    let n;
    if (typeof raw === "number") {
      n = raw;
    } else if (typeof raw === "string" && /^\d+$/.test(raw.trim())) {
      n = Number(raw.trim());
    } else {
      return { ok: false, error };
    }
    if (!Number.isInteger(n) || n < MIN_BREAK_MIN || n > MAX_BREAK_MIN) return { ok: false, error };
    return { ok: true, minutes: n };
  }

  /** breaks: optional { shortBreakMin, longBreakMin }; invalid values fall back to defaults. */
  function createState(durationMin, collection, breaks) {
    const v = validateDuration(durationMin);
    const minutes = v.ok ? v.minutes : DEFAULT_DURATION_MIN;
    const b = breaks || {};
    const sb = validateBreak(b.shortBreakMin);
    const lb = validateBreak(b.longBreakMin);
    return {
      durationMin: minutes,
      shortBreakMin: sb.ok ? sb.minutes : DEFAULT_SHORT_BREAK_MIN,
      longBreakMin: lb.ok ? lb.minutes : DEFAULT_LONG_BREAK_MIN,
      mode: "focus", // "focus" | "shortBreak" | "longBreak"
      completedFocus: 0, // focus sessions completed so far (drives the long break)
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
      mode: "focus",
      remainingMs: state.durationMin * 60000,
      sessionDurationMin: state.durationMin,
      distractionMs: 0,
      slime: "idle",
    });
  }

  /** Completes the session: remaining 0, reward slime, distractionMs frozen. */
  function completeSession(state) {
    return Object.assign({}, state, {
      status: "completed",
      remainingMs: 0,
      slime: "reward",
      completedFocus: (state.completedFocus || 0) + 1,
    });
  }

  function isBreak(state) {
    return state.mode === "shortBreak" || state.mode === "longBreak";
  }

  /** Which break follows the focus sessions completed so far. */
  function nextBreakMode(completedFocus) {
    return completedFocus > 0 && completedFocus % LONG_BREAK_EVERY === 0 ? "longBreak" : "shortBreak";
  }

  /** Starts the break after a completed focus session. Ignored in any other situation. */
  function startBreak(state) {
    if (state.status !== "completed" || isBreak(state)) return state;
    const mode = nextBreakMode(state.completedFocus);
    const min = mode === "longBreak" ? state.longBreakMin : state.shortBreakMin;
    return Object.assign({}, state, { status: "running", mode, remainingMs: min * 60000 });
  }

  /** Ends a break (timed out or skipped): ready for the next focus session. */
  function endBreak(state) {
    if (!isBreak(state)) return state;
    return Object.assign({}, state, {
      status: "idle",
      mode: "focus",
      remainingMs: state.durationMin * 60000,
      sessionDurationMin: state.durationMin,
    });
  }

  /** Sets both break lengths for the next break. A break in progress is unaffected. */
  function setBreakDurations(state, rawShort, rawLong) {
    const sb = validateBreak(rawShort);
    const lb = validateBreak(rawLong);
    const error = !sb.ok ? "Short break: " + sb.error : !lb.ok ? "Long break: " + lb.error : null;
    if (error) return { state, error };
    return { state: Object.assign({}, state, { shortBreakMin: sb.minutes, longBreakMin: lb.minutes }) };
  }

  /** Advances a running session by dtMs. No-op in any other status. */
  function tick(state, dtMs) {
    if (state.status !== "running") return state;
    const dt = Number(dtMs);
    if (!(dt > 0) || !isFinite(dt)) return state;
    if (isBreak(state)) {
      // Breaks only count down: no distraction tracking, no anger.
      const left = Math.max(0, state.remainingMs - dt);
      const next = Object.assign({}, state, { remainingMs: left });
      return left <= 0 ? endBreak(next) : next;
    }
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
    if (state.status === "running" && !isBreak(state) && STUDY_CLASSES.indexOf(detectedClass) !== -1) {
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
    if ((state.status === "idle" || state.status === "ended") && !isBreak(state)) {
      next.remainingMs = v.minutes * 60000;
      next.sessionDurationMin = v.minutes;
    }
    return { state: next };
  }

  /** Opens the end-session confirmation. Valid only while running. */
  function requestEnd(state) {
    if (state.status !== "running" || isBreak(state)) return state;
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
  /** Parses stored JSON; any invalid input (null, bad JSON, non-array, unknown id, duplicate) gives [].
   *  Legacy ids ("love") are mapped to current ids first. */
  function parseCollection(raw) {
    try {
      if (typeof raw !== "string") return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      const seen = new Set();
      const ids = parsed.map((id) =>
        typeof id === "string" && Object.prototype.hasOwnProperty.call(LEGACY_IDS, id) ? LEGACY_IDS[id] : id
      );
      for (const id of ids) {
        if (!isKnownId(id) || seen.has(id)) return [];
        seen.add(id);
      }
      return ids;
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
    ASSET_DIR,
    FRAMES,
    IDLE_EYES,
    ANGRY_MOUTHS,
    GIFT_MOUTHS,
    SLIME_STATES,
    ACCESSORIES,
    STORAGE_KEY,
    DEFAULT_SHORT_BREAK_MIN,
    DEFAULT_LONG_BREAK_MIN,
    MIN_BREAK_MIN,
    MAX_BREAK_MIN,
    LONG_BREAK_EVERY,
    BREAKS_STORAGE_KEY,
    validateBreak,
    isBreak,
    nextBreakMode,
    startBreak,
    endBreak,
    setBreakDurations,
    formatTime,
    validateDuration,
    acceptDetection,
    otherFrame,
    partPath,
    accessoryPath,
    slimeLayers,
    allSlimeAssetPaths,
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
