// Study Slime Pomodoro: DOM/IO shell.
// Pure logic lives in slime-logic.js (window.SlimeLogic).
// Must be served over http(s)/localhost so model files load and the webcam works.
//
// File layout (later tasks add to the marked sections):
//   1. Constants and DOM references
//   2. Status helpers
//   3. Model loading           (task 5.1)
//   4. Camera setup            (task 5.1)
//   5. Detection loop          (task 5.2: see startDetection hook)
//   6. Tick scheduler          (task 5.2)
//   7. Rendering               (task 5.3)
//   8. Dialog, rewards, storage (task 5.4)
//   9. Boot and Start handling (task 5.1; calls hooks from 5.2-5.4)

// ---------------------------------------------------------------------------
// 1. Constants and DOM references
// ---------------------------------------------------------------------------

const MODEL_DIR = "ai detection/my-pose-model/";
const MODEL_FILES = ["model.json", "metadata.json", "weights.bin"];
const MODEL_LOAD_TIMEOUT_MS = 10000;
const HEAD_CHECK_TIMEOUT_MS = 3000;

// This page lives in pomodoro/; the model and slime art live at the repo root.
const ASSET_ROOT = "../";

// Build an asset URL from a raw (unencoded) repo-root path so spaces are escaped.
function assetUrl(path) {
  return encodeURI(ASSET_ROOT + path);
}

const startBtn = document.getElementById("start-btn");
const statusEl = document.getElementById("status");
const canvas = document.getElementById("canvas");

let model = null;
let webcam = null;
let maxPredictions = 0;

// ---------------------------------------------------------------------------
// 2. Status helpers
// ---------------------------------------------------------------------------

function setStatus(text) {
  statusEl.textContent = text;
}

// ---------------------------------------------------------------------------
// 3. Model loading (Req 1.1, 1.4)
// ---------------------------------------------------------------------------

function withTimeout(promise, ms, message) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

// HEAD-check each model file in order; return the first path that fails, or null.
async function findFailingModelPath() {
  for (const file of MODEL_FILES) {
    const url = assetUrl(MODEL_DIR + file);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), HEAD_CHECK_TIMEOUT_MS);
    try {
      const res = await fetch(url, { method: "HEAD", signal: controller.signal });
      if (!res.ok) return MODEL_DIR + file;
    } catch (e) {
      return MODEL_DIR + file;
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

// Resolves true when the model is loaded. On failure, shows an error naming the
// failing path and resolves false. Never requests the webcam.
async function loadModel() {
  if (model) return true;
  setStatus("Loading model...");
  const base = assetUrl(MODEL_DIR);
  try {
    model = await withTimeout(
      tmPose.load(base + "model.json", base + "metadata.json"),
      MODEL_LOAD_TIMEOUT_MS,
      "timeout"
    );
    maxPredictions = model.getTotalClasses();
    return true;
  } catch (err) {
    console.error(err);
    model = null;
    const failing = await findFailingModelPath();
    const timedOut = err && err.message === "timeout";
    if (failing) {
      setStatus(`Error: could not load model file "${failing}". Click Start to retry.`);
    } else if (timedOut) {
      setStatus(`Error: loading the model from "${MODEL_DIR}" took longer than 10 seconds. Click Start to retry.`);
    } else {
      setStatus(`Error: could not load the model from "${MODEL_DIR}" (${err && err.message}). Click Start to retry.`);
    }
    return false;
  }
}

// ---------------------------------------------------------------------------
// 4. Camera setup (Req 1.3, 1.5, 4.7)
// ---------------------------------------------------------------------------

function cameraErrorMessage(err) {
  const name = err && err.name;
  if (name === "NotAllowedError" || name === "PermissionDeniedError" || name === "SecurityError") {
    return "Camera access was denied. The timer still works, but you will not earn rewards without a camera.";
  }
  if (
    name === "NotFoundError" ||
    name === "DevicesNotFoundError" ||
    name === "OverconstrainedError" ||
    !(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)
  ) {
    return "No webcam found. The timer still works, but you will not earn rewards without a camera.";
  }
  return `Camera cannot be accessed (${(err && err.message) || name || "unknown error"}). The timer still works, but you will not earn rewards without a camera.`;
}

// Call only after the model has loaded. Resolves true when the camera is live.
async function setupCamera() {
  if (webcam) return true;
  setStatus("Starting camera...");
  try {
    if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) {
      const e = new Error("mediaDevices unavailable");
      e.name = "NotFoundError";
      throw e;
    }
    const cam = new tmPose.Webcam(canvas.width, canvas.height, true); // flip
    await cam.setup();
    await cam.play();
    webcam = cam;
    setStatus("Camera ready.");
    return true;
  } catch (err) {
    console.error(err);
    webcam = null;
    setStatus(cameraErrorMessage(err));
    return false;
  }
}

// ---------------------------------------------------------------------------
// App state (created by slime-logic.js createState)
// ---------------------------------------------------------------------------

const L = window.SlimeLogic;
const timeDisplayEl = document.getElementById("time-display");
const durationInput = document.getElementById("duration-input");
const durationErrorEl = document.getElementById("duration-error");
const endBtn = document.getElementById("end-btn");
const topLabelEl = document.getElementById("top-label");

const NO_CLASS_TEXT = "no class detected";
const CAMERA_LOST_TEXT = "Camera lost. Reconnect your camera. Distraction tracking is paused.";
const TICK_INTERVAL_MS = 250;
const RECOVERY_POLL_MS = 1000;

// Initial state: slime idle, detectedClass null.
// The saved collection is loaded at startup; corrupt or missing data gives [] (Req 8.4, 8.5).
function loadCollection() {
  try {
    return L.parseCollection(window.localStorage.getItem(L.STORAGE_KEY));
  } catch (e) {
    return [];
  }
}

// Saved break lengths; missing or corrupt data gives the defaults.
function loadBreaks() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(L.BREAKS_STORAGE_KEY));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (e) {
    return {};
  }
}

function saveBreaks() {
  try {
    window.localStorage.setItem(
      L.BREAKS_STORAGE_KEY,
      JSON.stringify({ shortBreakMin: state.shortBreakMin, longBreakMin: state.longBreakMin })
    );
  } catch (e) {
    console.error(e); // settings still apply for this visit
  }
}

let state = L.createState(L.DEFAULT_DURATION_MIN, loadCollection(), loadBreaks());

function setState(next) {
  if (next === state) return;
  const prev = state;
  state = next;
  render();
  if (prev.status !== "completed" && next.status === "completed") handleCompletion();
}

// ---------------------------------------------------------------------------
// 5. Detection loop and camera-loss handling (Req 4.1, 4.2, 4.6, 5.6, 5.7)
// ---------------------------------------------------------------------------

let detectionRunning = false;
let cameraLostShown = false;
let recoveryTimer = null;
let boundTrack = null;

function currentTrack() {
  const video = webcam && webcam.webcam;
  const stream = video && video.srcObject;
  const tracks = stream && stream.getVideoTracks ? stream.getVideoTracks() : [];
  return tracks[0] || null;
}

function isTrackLive() {
  const t = currentTrack();
  return !!t && t.readyState === "live";
}

function showCameraLost() {
  if (cameraLostShown) return;
  cameraLostShown = true;
  setStatus(CAMERA_LOST_TEXT);
}

function clearCameraLost() {
  if (!cameraLostShown) return;
  cameraLostShown = false;
  setStatus("Camera ready.");
}

function onCameraLost() {
  setState(L.setCameraLive(state, false));
  showCameraLost();
  startRecoveryPolling();
}

function bindTrack() {
  const t = currentTrack();
  if (!t || t === boundTrack) return;
  boundTrack = t;
  t.addEventListener("ended", onCameraLost);
}

// Try to get a fresh video stream after the old track ended.
async function tryReacquireCamera() {
  try {
    if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) return;
    const stream = await navigator.mediaDevices.getUserMedia({ video: true });
    const video = webcam.webcam;
    video.srcObject = stream;
    await video.play();
  } catch (e) {
    // Still unavailable; the next poll tries again.
  }
}

function startRecoveryPolling() {
  if (recoveryTimer) return;
  recoveryTimer = setInterval(async () => {
    if (!isTrackLive()) await tryReacquireCamera();
    if (isTrackLive()) {
      clearInterval(recoveryTimer);
      recoveryTimer = null;
      bindTrack();
      setState(L.setCameraLive(state, true)); // no debounce or stability delay
      clearCameraLost();
    }
  }, RECOVERY_POLL_MS);
}

function showClassLabel() {
  topLabelEl.textContent = state.detectedClass || NO_CLASS_TEXT;
}

async function detectFrame() {
  webcam.update();
  const { pose, posenetOutput } = await model.estimatePose(webcam.canvas);
  const predictions = await model.predict(posenetOutput);
  const normalized = predictions.map((p) => ({
    className: String(p.className).trim(),
    probability: p.probability,
  }));
  const accepted = L.acceptDetection(state.detectedClass, normalized);
  if (accepted !== state.detectedClass) setState(L.setDetectedClass(state, accepted));

  const ctx = canvas.getContext("2d");
  ctx.drawImage(webcam.canvas, 0, 0);
  if (pose && typeof tmPose.drawKeypoints === "function") {
    const minPartConfidence = 0.5;
    tmPose.drawKeypoints(pose.keypoints, minPartConfidence, ctx);
    tmPose.drawSkeleton(pose.keypoints, minPartConfidence, ctx);
  }
}

async function detectionLoop() {
  if (webcam && model && state.cameraLive && isTrackLive()) {
    try {
      await detectFrame();
    } catch (err) {
      console.error(err);
    }
  }
  window.requestAnimationFrame(detectionLoop);
}

// Start the detection loop and camera-loss monitoring for `webcam`.
function startDetection() {
  bindTrack();
  if (detectionRunning) return;
  detectionRunning = true;
  window.requestAnimationFrame(detectionLoop);
}

// ---------------------------------------------------------------------------
// 6. Tick scheduler (Req 3.3, 5.1)
// ---------------------------------------------------------------------------

let tickTimer = null;
let lastTickAt = 0;

function runTick() {
  const now = performance.now();
  const dtMs = now - lastTickAt;
  lastTickAt = now;
  const wasBreak = L.isBreak(state);
  setState(L.tick(state, dtMs));
  if (wasBreak && !L.isBreak(state)) showToast("Break over. Press Start to focus again.", REWARD_TOAST_MS);
}

function startTicker() {
  if (tickTimer) return;
  lastTickAt = performance.now();
  tickTimer = setInterval(runTick, TICK_INTERVAL_MS);
}

// ---------------------------------------------------------------------------
// 7. Rendering: timer, End button, class label, layered slime
// ---------------------------------------------------------------------------

const slimeEl = document.getElementById("slime");
const accessoryCountEl = document.getElementById("accessory-count");
const toastEl = document.getElementById("toast");

const FRAME_MS = 1000; // frames 1 and 2 alternate every second
// How long the one-shot expressions play before the slime returns to idle.
const ONE_SHOT_DURATIONS_MS = { sad: 6000, reward: 6000 };
// Idle eyes switch between neutral and closed-happy at a random time in this range.
const IDLE_EYE_MIN_MS = 2 * 60000;
const IDLE_EYE_MAX_MS = 4 * 60000;
const ERROR_TOAST_MS = 5000;
const REWARD_TOAST_MS = 5000; // reward messages must stay visible >= 3 s (Req 7.5, 7.6, 8.6)

// Image paths that failed to load; these layers are skipped.
const failedImages = new Set();

let toastTimer = null;
function showToast(text, ms) {
  toastEl.textContent = text;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, ms || ERROR_TOAST_MS);
}

function showImageError(path) {
  showToast(`Error: could not load image "${path}".`, ERROR_TOAST_MS);
}

function markImageFailed(path) {
  if (failedImages.has(path)) return;
  failedImages.add(path);
  showImageError(path);
  drawSlime();
}

// Loads `url` in a detached Image. Rejects on a network `error` event or a
// decode() rejection; both count as a failed image request. Resolves the Image.
function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onerror = () => reject(new Error("network"));
    img.onload = () => {
      if (typeof img.decode !== "function") return resolve(img);
      Promise.resolve()
        .then(() => img.decode())
        .then(() => resolve(img), () => reject(new Error("decode")));
    };
    img.src = url;
  });
}

// Preload and decode every slime part and accessory at startup so frame
// swaps don't flicker (Req 1.7, 1.8).
function preloadAll() {
  return Promise.all(
    L.allSlimeAssetPaths().map((path) => loadImage(assetUrl(path)).catch(() => markImageFailed(path)))
  );
}

// --- Slime animation -------------------------------------------------------

let frame = 1; // 1 or 2; every layer uses this number
let variant = { idleEye: "neutral", angryMouth: "down", giftMouth: "smile" };
let shownSlime = null; // expression currently on screen
let frameTimer = null;
let oneShotTimer = null;
let idleEyeTimer = null;
const layerEls = [];

function randomOf(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function scheduleOneShotFinish(slime, delayMs) {
  clearTimeout(oneShotTimer);
  oneShotTimer = setTimeout(() => {
    oneShotTimer = null;
    setState(L.animationFinished(state, slime));
  }, delayMs);
}

function startFrameTimer() {
  clearInterval(frameTimer);
  frameTimer = setInterval(() => {
    frame = L.otherFrame(frame);
    drawSlime();
  }, FRAME_MS);
}

function scheduleIdleEyeChange() {
  clearTimeout(idleEyeTimer);
  const delay = IDLE_EYE_MIN_MS + Math.random() * (IDLE_EYE_MAX_MS - IDLE_EYE_MIN_MS);
  idleEyeTimer = setTimeout(() => {
    variant.idleEye = variant.idleEye === "neutral" ? "closed happy" : "neutral";
    drawSlime();
    scheduleIdleEyeChange();
  }, delay);
}

function layerEl(i) {
  while (layerEls.length <= i) {
    const img = document.createElement("img");
    img.className = "slime-layer";
    img.alt = "";
    img.addEventListener("error", () => {
      const path = img.dataset.path;
      if (path) markImageFailed(path);
    });
    slimeEl.appendChild(img);
    layerEls.push(img);
  }
  return layerEls[i];
}

// Draw the current expression at the current frame. Only changed layers get a new src.
function drawSlime() {
  const paths = L.slimeLayers(state.slime, frame, variant, state.collection).filter(
    (p) => !failedImages.has(p)
  );
  paths.forEach((path, i) => {
    const img = layerEl(i);
    if (img.dataset.path !== path) {
      img.dataset.path = path;
      img.src = assetUrl(path);
    }
    img.hidden = false;
  });
  for (let i = paths.length; i < layerEls.length; i++) layerEls[i].hidden = true;
}

// On an expression change, the new expression starts on the other frame number
// (e.g. angry on frame 1 -> idle starts on frame 2) and the 1 s cycle restarts.
function renderSlime() {
  if (state.slime !== shownSlime) {
    const first = shownSlime === null;
    shownSlime = state.slime;
    if (!first) frame = L.otherFrame(frame);
    if (state.slime === "angry") variant.angryMouth = randomOf(L.ANGRY_MOUTHS);
    if (state.slime === "reward") variant.giftMouth = randomOf(L.GIFT_MOUTHS);
    startFrameTimer();
    clearTimeout(oneShotTimer);
    oneShotTimer = null;
    if (ONE_SHOT_DURATIONS_MS[state.slime]) {
      scheduleOneShotFinish(state.slime, ONE_SHOT_DURATIONS_MS[state.slime]);
    }
  }
  drawSlime();
}

const MODE_LABELS = { focus: "Focus", shortBreak: "Short break", longBreak: "Long break" };

function render() {
  const seconds = Math.ceil(state.remainingMs / 1000);
  timeDisplayEl.textContent = L.formatTime(seconds);
  const onBreak = L.isBreak(state);
  const active = state.status === "running" || state.status === "confirming";
  modeLabelEl.textContent = MODE_LABELS[state.mode] || MODE_LABELS.focus;
  timerPanelEl.classList.toggle("on-break", onBreak);
  endBtn.hidden = !active;
  endBtn.textContent = onBreak ? "Skip break" : "End";
  durationInput.disabled = active && !onBreak; // the next focus length can be set during a break
  showClassLabel();
  accessoryCountEl.textContent = L.counterText(state.collection);
  renderSlime(); // accessories are layers of the slime
  renderDialog();
}

// ---------------------------------------------------------------------------
// 8. Dialog, rewards, storage (Req 6.1-6.5, 6.7, 7.3-7.6, 8.3-8.6)
// ---------------------------------------------------------------------------

const confirmDialogEl = document.getElementById("confirm-dialog");
const confirmEndBtn = document.getElementById("confirm-end-btn");
const cancelEndBtn = document.getElementById("cancel-end-btn");

// Keep the dialog open exactly while the state is "confirming".
function renderDialog() {
  const want = state.status === "confirming";
  if (want && !confirmDialogEl.open) {
    if (typeof confirmDialogEl.showModal === "function") confirmDialogEl.showModal();
    else confirmDialogEl.setAttribute("open", "");
  } else if (!want && confirmDialogEl.open) {
    if (typeof confirmDialogEl.close === "function") confirmDialogEl.close();
    else confirmDialogEl.removeAttribute("open");
  }
}

function onEndClick() {
  if (L.isBreak(state)) {
    setState(L.endBreak(state)); // skip the break; no confirmation, no sad slime
    return;
  }
  setState(L.requestEnd(state)); // ignored unless running (Req 6.7)
}

function onConfirmEnd() {
  setState(L.confirmEnd(state)); // timer reset, slime sad, collection unchanged
}

function onCancelEnd() {
  setState(L.cancelEnd(state));
}

// Called once when a session completes. The reward animation and the frozen
// distraction time are already in state; a failed save leaves them applied.
function handleCompletion() {
  grantReward();
  setState(L.startBreak(state)); // short break, or long break after every 4th session
}

function grantReward() {
  const id = L.pickReward(state.collection);
  if (id === null) {
    showToast("All accessories unlocked!", REWARD_TOAST_MS);
    return;
  }
  const next = L.applyReward(state.collection, id);
  try {
    window.localStorage.setItem(L.STORAGE_KEY, L.serializeCollection(next));
  } catch (e) {
    console.error(e);
    // Discard `next`: collection unchanged, accessory not unlocked.
    showToast("Reward could not be saved.", REWARD_TOAST_MS);
    return;
  }
  setState(Object.assign({}, state, { collection: next }));
  const acc = L.ACCESSORIES.find((a) => a.id === id);
  showToast(`You unlocked: ${acc ? acc.name : id}!`, REWARD_TOAST_MS);
}

// Hooks for unit tests (task 5.5).
window.SlimeShell = {
  getState: () => state,
  setState,
  render,
  loadImage,
  preloadAll,
  drawSlime,
  showToast,
  handleCompletion,
  failedImages,
  getFrame: () => frame,
  getVariant: () => Object.assign({}, variant),
  ONE_SHOT_DURATIONS_MS,
  FRAME_MS,
};

// ---------------------------------------------------------------------------
// Timer / Breaks tabs and break settings
// ---------------------------------------------------------------------------

const timerPanelEl = document.getElementById("timer-panel");
const modeLabelEl = document.getElementById("mode-label");
const tabs = [
  { tab: document.getElementById("tab-timer"), panel: document.getElementById("panel-timer") },
  { tab: document.getElementById("tab-breaks"), panel: document.getElementById("panel-breaks") },
];
const shortBreakInput = document.getElementById("short-break-input");
const longBreakInput = document.getElementById("long-break-input");
const breaksErrorEl = document.getElementById("breaks-error");

function selectTab(index, focus) {
  tabs.forEach((t, i) => {
    const on = i === index;
    t.tab.setAttribute("aria-selected", String(on));
    t.tab.tabIndex = on ? 0 : -1;
    t.panel.hidden = !on;
  });
  if (focus) tabs[index].tab.focus();
}

function onTabKeydown(e) {
  const current = tabs.findIndex((t) => t.tab === e.currentTarget);
  let next = null;
  if (e.key === "ArrowRight") next = (current + 1) % tabs.length;
  else if (e.key === "ArrowLeft") next = (current - 1 + tabs.length) % tabs.length;
  else if (e.key === "Home") next = 0;
  else if (e.key === "End") next = tabs.length - 1;
  if (next === null) return;
  e.preventDefault();
  selectTab(next, true);
}

function applyBreakInputs() {
  const res = L.setBreakDurations(state, shortBreakInput.value, longBreakInput.value);
  breaksErrorEl.textContent = res.error || "";
  breaksErrorEl.hidden = !res.error;
  if (res.error) return;
  setState(res.state);
  saveBreaks();
}

// ---------------------------------------------------------------------------
// Session start and duration input (Req 3.2, 3.4, 3.7, 3.8)
// ---------------------------------------------------------------------------

function showDurationError(text) {
  durationErrorEl.textContent = text || "";
  durationErrorEl.hidden = !text;
}

// Applies the input value to state. Returns true when valid; on invalid input
// shows error text and keeps the previous duration.
function applyDurationInput() {
  const res = L.setDuration(state, durationInput.value);
  if (res.error) {
    showDurationError(res.error);
    return false;
  }
  showDurationError("");
  setState(res.state);
  return true;
}

// Start a study session. `cameraLive` is false when no camera is available;
// the timer still runs.
function beginSession(cameraLive) {
  const live = !!cameraLive && isTrackLive();
  let next = L.setCameraLive(state, live);
  next = L.startSession(next);
  setState(next);
  lastTickAt = performance.now();
  startTicker();
}

// ---------------------------------------------------------------------------
// 9. Boot and Start handling
// ---------------------------------------------------------------------------

const isFileProtocol = location.protocol === "file:";

async function onStartClick() {
  // Ignore Start while a session or break is active (Req 3.4).
  if (state.status === "running" || state.status === "confirming") return;
  if (!applyDurationInput()) return;
  startBtn.disabled = true;
  let cameraLive = false;

  if (!isFileProtocol) {
    const modelOk = await loadModel();
    if (!modelOk) {
      startBtn.disabled = false; // keep Start available for retry
      return;
    }
    cameraLive = await setupCamera();
    if (cameraLive) startDetection();
  }

  startBtn.disabled = false;
  beginSession(cameraLive);
}

function boot() {
  if (isFileProtocol) {
    setStatus(
      "This page was opened from a file. Open it through the local server instead: run `python3 -m http.server 8000` in the project folder, then visit http://localhost:8000/pomodoro/. The timer works, but the camera and pose model are disabled."
    );
  }
  durationInput.addEventListener("input", () => {
    const focusActive = (state.status === "running" || state.status === "confirming") && !L.isBreak(state);
    if (focusActive) return;
    applyDurationInput();
  });
  shortBreakInput.value = String(state.shortBreakMin);
  longBreakInput.value = String(state.longBreakMin);
  shortBreakInput.addEventListener("input", applyBreakInputs);
  longBreakInput.addEventListener("input", applyBreakInputs);
  tabs.forEach((t, i) => {
    t.tab.addEventListener("click", () => selectTab(i, false));
    t.tab.addEventListener("keydown", onTabKeydown);
  });
  startBtn.addEventListener("click", onStartClick);
  endBtn.addEventListener("click", onEndClick);
  confirmEndBtn.addEventListener("click", onConfirmEnd);
  cancelEndBtn.addEventListener("click", onCancelEnd);
  // Escape cancels the dialog the same way as "Keep studying".
  confirmDialogEl.addEventListener("cancel", (e) => {
    e.preventDefault();
    onCancelEnd();
  });
  render(); // shows 25:00, the idle slime, and "no class detected" at startup
  scheduleIdleEyeChange();
  preloadAll();
}

boot();
