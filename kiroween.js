const pet = document.getElementById('pet');
const bubble = document.getElementById('bubble');
let x = innerWidth / 2 - 40, y = innerHeight / 2 - 45;
let state = 'idle', target = null, idleTimer = 0, dragOff = null, downAt = null;

const place = () => { pet.style.left = x + 'px'; pet.style.top = y + 'px'; };
const clamp = () => {
  x = Math.max(0, Math.min(innerWidth - pet.offsetWidth, x));
  y = Math.max(0, Math.min(innerHeight - pet.offsetHeight, y));
};
const say = (text) => {
  bubble.textContent = text;
  bubble.classList.add('show');
  clearTimeout(say.t);
  say.t = setTimeout(() => bubble.classList.remove('show'), 1500);
};
const setState = (s) => {
  state = s;
  pet.classList.toggle('walking', s === 'walk');
  pet.classList.toggle('sleeping', s === 'sleep');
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
    pet.classList.add('dragging');
    say('Wheee!');
  }
  if (state === 'drag') { x = e.clientX - dragOff.dx; y = e.clientY - dragOff.dy; clamp(); place(); }
});
const release = () => {
  if (!dragOff) return;
  dragOff = null;
  pet.classList.remove('dragging');
  if (state === 'drag') { setState('idle'); say('Phew'); } else poke();
  idleTimer = 0;
};
pet.addEventListener('pointerup', release);
pet.addEventListener('pointercancel', release);
pet.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); poke(); } });

function poke() {
  const wasAsleep = state === 'sleep';
  setState('idle');
  idleTimer = 0;
  pet.classList.remove('happy');
  void pet.offsetWidth; // restart animation
  pet.classList.add('happy');
  say(wasAsleep ? 'Huh?! I was napping' : ['Hi!', 'Hehe', 'Boo!', 'Again!'][Math.floor(Math.random() * 4)]);
}

// --- Automation: idle -> wander / sleep ---
let last = performance.now();
function tick(now) {
  const dt = (now - last) / 1000;
  last = now;
  if (state === 'idle') {
    idleTimer += dt;
    if (idleTimer > 20) { setState('sleep'); say('Zzz...'); }
    else if (Math.random() < dt * 0.3) {
      target = { x: Math.random() * (innerWidth - 80), y: Math.random() * (innerHeight - 90) };
      setState('walk');
    }
  } else if (state === 'walk') {
    const dx = target.x - x, dy = target.y - y, d = Math.hypot(dx, dy), step = 80 * dt;
    pet.classList.toggle('flip', dx < 0);
    if (d <= step) { x = target.x; y = target.y; setState('idle'); }
    else { x += dx / d * step; y += dy / d * step; }
    place();
  }
  requestAnimationFrame(tick);
}
addEventListener('resize', () => { clamp(); place(); });
place();
requestAnimationFrame(tick);
