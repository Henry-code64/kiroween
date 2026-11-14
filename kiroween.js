const app = document.getElementById('app');
const pet = document.getElementById('pet');
const bubble = document.getElementById('bubble');
// The pet may live in the main page or the pop-out window; always use the window it is in.
const win = () => pet.ownerDocument.defaultView;

// --- Sprites: sprites/pet.png, built from sprites/source-sheet.webp by sprites/slice.py ---
// One atlas row per sheet row; each row has uniform cells with the feet at the bottom centre.
const ROWS = {
  walk: { y: 0, w: 80, h: 176 },
  sprint: { y: 176, w: 133, h: 154 },
  jump: { y: 330, w: 110, h: 204 },
  drag: { y: 534, w: 235, h: 202 },
};
const ATLAS_W = 931, ATLAS_H = 736, SCALE = 0.55;
// name: [row, frames, fps, loop, y-offsets (px, for the jump arc)]
const ANIMS = {
  idle: ['walk', [0]],
  walk: ['walk', [0, 1, 2, 3, 4], 8, true],
  sprint: ['sprint', [0, 1, 2, 3, 4, 5, 6], 14, true],
  jump: ['jump', [0, 1, 2, 3, 4], 9, false, [0, -18, -34, -18, 0]],
  grab: ['drag', [0]],
  dragged: ['drag', [1]],
  dropped: ['drag', [2]],
  sleep: ['drag', [1]], // no sleep sprite in the sheet; the lying-down frame reads as a nap
};
let anim = 'idle', animT = 0, w = 0, h = 0, lift = 0;
pet.style.backgroundSize = `${ATLAS_W * SCALE}px ${ATLAS_H * SCALE}px`;

function setAnim(name) {
  if (anim !== name) { anim = name; animT = 0; }
  drawFrame();
}
const animDone = () => { const [, f, fps] = ANIMS[anim]; return fps ? animT * fps >= f.length : true; };
function drawFrame() {
  const [row, frames, fps, loop, lifts] = ANIMS[anim];
  const r = ROWS[row];
  let i = fps ? Math.floor(animT * fps) : 0;
  i = loop ? i % frames.length : Math.min(i, frames.length - 1);
  w = r.w * SCALE; h = r.h * SCALE; lift = lifts ? lifts[i] : 0;
  pet.style.width = w + 'px';
  pet.style.height = h + 'px';
  pet.style.backgroundPosition = `${-frames[i] * w}px ${-r.y * SCALE}px`;
  place();
}

// x, y = the pet's feet (bottom centre).
let x = innerWidth / 2, y = innerHeight / 2 + 50;
let state = 'idle', target = null, idleTimer = 0, dragOff = null, downAt = null, stateT = 0, lastMove = null;

const place = () => { pet.style.left = x - w / 2 + 'px'; pet.style.top = y - h + lift + 'px'; };
const clamp = () => {
  x = Math.max(w / 2, Math.min(win().innerWidth - w / 2, x));
  y = Math.max(h, Math.min(win().innerHeight, y));
};
const say = (text, ms = 1500) => {
  bubble.textContent = text;
  bubble.classList.add('show');
  clearTimeout(say.t);
  say.t = setTimeout(() => bubble.classList.remove('show'), ms);
};
const setState = (s) => {
  state = s;
  stateT = 0;
  setAnim({ walk: target?.sprint ? 'sprint' : 'walk', drag: 'grab' }[s] || s);
};

// --- Interaction: drag + tap ---
pet.addEventListener('pointerdown', (e) => {
  pet.setPointerCapture(e.pointerId);
  dragOff = { dx: e.clientX - x, dy: e.clientY - y };
  downAt = { x: e.clientX, y: e.clientY };
});
pet.addEventListener('pointermove', (e) => {
  if (!dragOff) return;
  if (state !== 'drag' && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 5) {
    setState('drag');
    say('Hey! Put me down!');
  }
  if (state !== 'drag') return;
  // Fast sideways drag shows the "dragged" sprite; slow or still shows the grab sprite.
  const now = performance.now();
  if (lastMove) {
    const vx = (e.clientX - lastMove.x) / Math.max(1, now - lastMove.t) * 1000;
    if (Math.abs(vx) > 400) { setAnim('dragged'); pet.classList.toggle('flip', vx < 0); }
    else if (Math.abs(vx) < 100) setAnim('grab');
  }
  lastMove = { x: e.clientX, t: now };
  x = e.clientX - dragOff.dx; y = e.clientY - dragOff.dy; clamp(); place();
});
const release = () => {
  if (!dragOff) return;
  dragOff = null;
  lastMove = null;
  if (state === 'drag') { setState('dropped'); say('Whoa!'); } else poke();
  idleTimer = 0;
};
pet.addEventListener('pointerup', release);
pet.addEventListener('pointercancel', release);
pet.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); poke(); } });

function poke() {
  if (state === 'drag') return;
  const wasAsleep = state === 'sleep';
  idleTimer = 0;
  setState('jump');
  say(wasAsleep ? 'Huh?! I was napping' : ['Hi!', 'Hehe', 'Boo!', 'Again!'][Math.floor(Math.random() * 4)]);
}

// --- Automation: idle -> wander (walk or sprint) / sleep ---
// performance.now() of the main page, so time stays consistent when the pet moves windows.
let last = performance.now(), rafWin = null, rafId = 0;
function tick() {
  const now = performance.now();
  const dt = (now - last) / 1000;
  last = now;
  animT += dt;
  stateT += dt;
  if (state === 'idle') {
    idleTimer += dt;
    if (idleTimer > 20) { setState('sleep'); say('Zzz...'); }
    else if (Math.random() < dt * 0.3) {
      const tx = w / 2 + Math.random() * (win().innerWidth - w);
      const ty = h + Math.random() * (win().innerHeight - h);
      target = { x: tx, y: ty, sprint: Math.hypot(tx - x, ty - y) > 300 };
      setState('walk');
    }
  } else if (state === 'walk') {
    const dx = target.x - x, dy = target.y - y, d = Math.hypot(dx, dy), step = (target.sprint ? 200 : 60) * dt;
    pet.classList.toggle('flip', dx < 0);
    if (d <= step) { x = target.x; y = target.y; setState('idle'); }
    else { x += dx / d * step; y += dy / d * step; }
  } else if (state === 'jump' && animDone()) setState('idle');
  else if (state === 'dropped' && stateT > 0.6) { setState('idle'); say('Phew'); }
  drawFrame();
  schedule();
}
// Frames come from the pet's current window: a hidden main tab stops its frames, the pop-out keeps going.
function schedule() { rafWin = win(); rafId = rafWin.requestAnimationFrame(tick); }
function moved() {
  rafWin.cancelAnimationFrame(rafId);
  if (state === 'walk') setState('idle'); // old target may be outside the new window
  clamp(); place(); schedule();
}

// --- Timer ---
const tDisplay = document.getElementById('tDisplay');
const tMin = document.getElementById('tMin');
const tSec = document.getElementById('tSec');
const tStart = document.getElementById('tStart');
const timerBox = tDisplay.parentElement;
let endAt = null, left = 0, audio = null; // left = paused remainder in ms, 0 = not started

const fmt = (ms) => {
  const s = Math.ceil(ms / 1000);
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
};
const setMs = () => (Math.max(0, +tMin.value || 0) * 60 + Math.min(59, Math.max(0, +tSec.value || 0))) * 1000;

function render() {
  const ms = endAt ? endAt - Date.now() : left || setMs();
  tDisplay.textContent = fmt(Math.max(0, ms));
  tStart.textContent = endAt ? 'Pause' : left ? 'Resume' : 'Start';
  tMin.disabled = tSec.disabled = !!(endAt || left);
  // Title shows the countdown so it is visible from other tabs.
  document.title = endAt ? fmt(ms) + ' – Desktop Pet' : 'Desktop Pet';
}
function startPause() {
  timerBox.classList.remove('done');
  if (endAt) { left = endAt - Date.now(); endAt = null; render(); return; }
  if (!left) left = setMs();
  if (left <= 0) return;
  endAt = Date.now() + left;
  left = 0;
  audio ??= new AudioContext(); // must be created on a click so it may play later
  if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
  say('Timer on!');
  render();
}
function reset() { endAt = null; left = 0; timerBox.classList.remove('done'); render(); }
function beep() {
  if (!audio) return;
  [0, 0.3, 0.6].forEach((t) => {
    const o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = 880; g.gain.value = 0.2;
    o.connect(g).connect(audio.destination);
    o.start(audio.currentTime + t); o.stop(audio.currentTime + t + 0.15);
  });
}
function done() {
  endAt = null; left = 0;
  timerBox.classList.add('done');
  poke();
  say("Time's up!", 5000);
  beep();
  if ('Notification' in window && Notification.permission === 'granted') {
    new Notification("Time's up!", { body: 'Your desktop pet timer finished.' });
  }
}
// shortcut: hidden tabs throttle timers (up to ~1 min late after 5 min hidden in Chrome); use a Service Worker push if exact alerts are needed.
setInterval(() => { if (endAt && Date.now() >= endAt) done(); render(); }, 250);
tStart.addEventListener('click', startPause);
document.getElementById('tReset').addEventListener('click', reset);
tMin.addEventListener('input', render);
tSec.addEventListener('input', render);

// --- Focus watch: eye keypoints + Teachable Machine pose classes (study / thinking / distracted) ---
const MODEL_URL = './ai%20detection/my-pose-model/';
const MIN_CONFIDENCE = 0.7;
const camBtn = document.getElementById('camBtn');
const camStatus = document.getElementById('camStatus');
let model = null, webcam = null, camTimer = 0, busy = false;
let lastSeen = 0, lastNag = 0, focusLabel = '';

async function toggleCam() {
  if (webcam) {
    clearInterval(camTimer);
    webcam.stop();
    webcam = null;
    camBtn.textContent = 'Watch me';
    camStatus.textContent = '';
    return;
  }
  camBtn.disabled = true;
  camStatus.textContent = 'Loading model...';
  try {
    model ??= await tmPose.load(MODEL_URL + 'model.json', MODEL_URL + 'metadata.json');
    const cam = new tmPose.Webcam(200, 200, true);
    await cam.setup();
    await cam.play();
    webcam = cam;
    lastSeen = Date.now();
    // setInterval (not rAF) so checks keep running while the tab is hidden (throttled to ~1/s there).
    camTimer = setInterval(watch, 500);
    camBtn.textContent = 'Stop watching';
    camStatus.textContent = 'Watching...';
  } catch (err) {
    console.error(err);
    camStatus.textContent = 'Camera error: ' + err.message;
  }
  camBtn.disabled = false;
}

async function watch() {
  if (busy || !webcam) return;
  busy = true;
  try {
    webcam.update();
    const { pose, posenetOutput } = await model.estimatePose(webcam.canvas);
    const eyes = pose ? pose.keypoints.filter((k) => (k.part === 'leftEye' || k.part === 'rightEye') && k.score > 0.5).length : 0;
    if (eyes) lastSeen = Date.now();
    const best = (await model.predict(posenetOutput)).reduce((a, b) => (b.probability > a.probability ? b : a));
    react(eyes, Date.now() - lastSeen, best.probability >= MIN_CONFIDENCE ? best.className.trim() : '');
  } catch (err) {
    console.error(err);
  } finally {
    busy = false;
  }
}

function react(eyes, awayMs, label) {
  camStatus.textContent = eyes
    ? `Eyes seen (${eyes}/2) · ${label || '...'}`
    : `Eyes not seen ${Math.round(awayMs / 1000)}s`;
  const now = Date.now();
  if (now - lastNag < 8000) return; // don't spam the user
  if (awayMs > 10000) {
    lastNag = now;
    say('Where did you go?', 3000);
  } else if (label === 'distracted') {
    lastNag = now;
    poke();
    say('Hey! Focus!', 3000);
  } else if (label && focusLabel === 'distracted') {
    lastNag = now;
    say('Good, back to it!', 3000);
  }
  if (label) focusLabel = label;
}
camBtn.addEventListener('click', toggleCam);

// --- Background: pop the pet into an always-on-top window (Chrome/Edge Document Picture-in-Picture) ---
const popBtn = document.getElementById('popout');
let pipWin = null;
if ('documentPictureInPicture' in window) popBtn.hidden = false;
popBtn.addEventListener('click', async () => {
  if (pipWin) { pipWin.close(); return; }
  pipWin = await documentPictureInPicture.requestWindow({ width: 320, height: 360 });
  const link = pipWin.document.createElement('link');
  link.rel = 'stylesheet';
  link.href = new URL('style.css', location.href).href;
  link.onload = moved;
  pipWin.document.head.append(link);
  pipWin.document.body.append(app);
  popBtn.textContent = 'Bring pet back';
  moved();
  pipWin.addEventListener('resize', () => { clamp(); place(); });
  pipWin.addEventListener('pagehide', () => {
    document.body.append(app);
    pipWin = null;
    popBtn.textContent = 'Pop out pet';
    moved();
  });
});

addEventListener('resize', () => { clamp(); place(); });
drawFrame();
render();
schedule();
