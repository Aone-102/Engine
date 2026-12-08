import { PRESETS, Sim } from './sim.js';
import { EngineAudio } from './audio.js';
import { EngineView, Tachometer } from './visual.js';

const $ = (id) => document.getElementById(id);

const sim = new Sim(PRESETS[0]);
const audio = new EngineAudio();
const view = new EngineView($('engineCanvas'), sim);
const tach = new Tachometer($('tachCanvas'));

const el = {
  engines: $('engines'),
  speed: $('speedVal'),
  gear: $('gearVal'),
  rpm: $('rpmVal'),
  boost: $('boostVal'),
  tq: $('tqVal'),
  hp: $('hpVal'),
  name: $('engineName'),
  sub: $('engineSub'),
  layout: $('layoutTag'),
  ignition: $('ignition'),
  accel: $('accel'),
  brake: $('brake'),
  shiftUp: $('shiftUp'),
  shiftDown: $('shiftDown'),
  autoBtn: $('autoBtn'),
  vol: $('volRange'),
};

let currentIndex = 0;

// ---------------------------------------------------------------- presets

function buildChips() {
  el.engines.innerHTML = '';
  PRESETS.forEach((p, i) => {
    const b = document.createElement('button');
    b.className = 'chip' + (i === currentIndex ? ' active' : '');
    b.type = 'button';
    b.innerHTML = '<b class="long"></b><b class="short"></b><span></span>';
    b.querySelector('.long').textContent = p.name;
    b.querySelector('.short').textContent = p.short || p.name;
    b.querySelector('span').textContent = p.tag;
    b.addEventListener('click', () => selectPreset(i));
    el.engines.appendChild(b);
  });
}

async function selectPreset(i) {
  currentIndex = i;
  const p = PRESETS[i];
  const wasOn = sim.on || sim.cranking > 0;

  sim.pops.length = 0;
  sim.setPreset(p);
  view.angle = 0;

  // rebuild the audio graph for the new engine character
  if (audio.ready) {
    audio.dispose();
    if (wasOn) {
      await audio.init(p);
      audio.setVolume(el.vol.value / 100);
      sim.start();
    }
  }

  el.name.textContent = p.name;
  el.sub.textContent = p.sub;
  el.layout.textContent =
    p.layout === 'v'
      ? 'V' + p.cylinders + ' · ' + p.bankAngle + '° 뱅크 · ' + p.cylinders + '기통'
      : p.layout === 'rotary'
      ? '2로터 · 렌크셀'
      : '직렬 ' + p.cylinders + '기통';

  [...el.engines.children].forEach((c, idx) => c.classList.toggle('active', idx === i));
}

// ---------------------------------------------------------------- ignition

async function toggleIgnition() {
  if (sim.on || sim.cranking > 0) {
    sim.stop();
    return;
  }
  await audio.init(sim.p);
  audio.setVolume(el.vol.value / 100);
  sim.start();
}

el.ignition.addEventListener('click', toggleIgnition);

// ---------------------------------------------------------------- pedals

function setAccel(v) {
  sim.pedal = v;
  el.accel.classList.toggle('down', v > 0);
}

function setBrake(v) {
  sim.brakePedal = v;
  el.brake.classList.toggle('down', v > 0);
}

// One pointer per pedal, captured by the pedal itself: on a touch screen both
// pedals can be held at once and a finger sliding off does not release them.
function bindPedal(node, set) {
  let activeId = null;
  node.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    activeId = e.pointerId;
    try { node.setPointerCapture(e.pointerId); } catch (err) { /* unsupported */ }
    set(1);
  });
  const end = (e) => {
    if (activeId !== null && e.pointerId !== activeId) return;
    activeId = null;
    set(0);
  };
  node.addEventListener('pointerup', end);
  node.addEventListener('pointercancel', end);
  node.addEventListener('lostpointercapture', end);
  node.addEventListener('contextmenu', (e) => e.preventDefault());
}

bindPedal(el.accel, setAccel);
bindPedal(el.brake, setBrake);

function releaseAll() {
  setAccel(0);
  setBrake(0);
}

// ---------------------------------------------------------------- gearbox

function shift(dir) {
  sim.shift(dir);
  el.autoBtn.classList.remove('on');
  sim.auto = false;
}

el.shiftUp.addEventListener('click', () => shift(1));
el.shiftDown.addEventListener('click', () => shift(-1));

el.autoBtn.addEventListener('click', () => {
  sim.auto = !sim.auto;
  el.autoBtn.classList.toggle('on', sim.auto);
});

// ---------------------------------------------------------------- keyboard

const keys = new Set();

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === ' ' || k === 'w' || k === 's' || k === 'arrowup' || k === 'arrowdown') e.preventDefault();
  if (keys.has(k)) return;
  keys.add(k);

  if (k === ' ' || k === 'w') setAccel(1);
  if (k === 's') setBrake(1);
  if (k === 'arrowup') shift(1);
  if (k === 'arrowdown') shift(-1);
  if (k === 'r') toggleIgnition();
});

window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  keys.delete(k);
  if (k === ' ' || k === 'w') setAccel(0);
  if (k === 's') setBrake(0);
});

window.addEventListener('blur', () => {
  keys.clear();
  releaseAll();
});

// ---------------------------------------------------------------- sound

const muteBtn = $('muteBtn');
let muted = false;
muteBtn.addEventListener('click', () => {
  muted = !muted;
  audio.setMuted(muted);
  muteBtn.textContent = muted ? '🔇' : '🔊';
  muteBtn.classList.toggle('off', muted);
});

el.vol.addEventListener('input', () => {
  const v = el.vol.value / 100;
  audio.setVolume(v);
  el.vol.style.background =
    'linear-gradient(90deg, var(--amber) ' + el.vol.value + '%, #2b333d ' + el.vol.value + '%)';
});
el.vol.dispatchEvent(new Event('input'));

// ---------------------------------------------------------------- hud

let hudAcc = 0;
let audioAcc = 0;

function updateHud() {
  const p = sim.p;
  const rpm = Math.round(sim.rpm / 10) * 10;
  const kmh = Math.round(sim.speed * 3.6);
  const tq = Math.round(sim.torqueOut);
  const hp = Math.round((sim.torqueOut * sim.rpm) / 9549 * 1.36);

  el.speed.textContent = kmh;
  el.gear.textContent = sim.gear === 0 ? 'N' : String(sim.gear);
  el.rpm.textContent = rpm;
  el.boost.innerHTML = (sim.boost).toFixed(1) + '<small>bar</small>';
  el.tq.innerHTML = tq + '<small>Nm</small>';
  el.hp.innerHTML = Math.max(0, hp) + '<small>ps</small>';

  el.ignition.textContent = sim.cranking > 0 ? '크랭킹' : sim.on ? '정지' : '시동';
  el.ignition.classList.toggle('on', sim.on);

  // pedal fills mirror the actual pedal positions
  const accelFill = el.accel.querySelector('i');
  if (accelFill) accelFill.style.transform = 'scaleX(' + sim.throttle.toFixed(3) + ')';
  const brakeFill = el.brake.querySelector('i');
  if (brakeFill) brakeFill.style.transform = 'scaleX(' + sim.brake.toFixed(3) + ')';
}

// ---------------------------------------------------------------- loop

let last = performance.now();
let lastIdleDraw = -1e9;

function frame(now) {
  let dt = (now - last) / 1000;
  last = now;
  if (!Number.isFinite(dt) || dt < 0) dt = 0;
  dt = Math.min(dt, 0.05);

  sim.update(dt);

  // with the engine off nothing moves, so don't repaint 60x a second
  const moving = sim.on || sim.cranking > 0 || sim.rpm > 1;
  if (moving || now - lastIdleDraw > 250) {
    lastIdleDraw = now;
    view.draw(dt);
    tach.draw(
      sim.rpm,
      sim.p.redline,
      sim.maxRpm,
      sim.boost,
      sim.p.turbo ? sim.p.turbo.maxBoost : 0,
      sim.cutting,
      sim.on
    );
  }

  // 30 Hz is plenty: every parameter is smoothed with setTargetAtTime
  audioAcc += dt;
  if (audioAcc >= 1 / 30) {
    audioAcc = 0;
    audio.update({
      rpm: sim.rpm,
      throttle: sim.throttle,
      boost: sim.boost,
      cutting: sim.cutting,
      on: sim.on,
      pops: sim.pops,
    });
  }

  hudAcc += dt;
  if (hudAcc > 0.05) {
    hudAcc = 0;
    updateHud();
  }

  requestAnimationFrame(frame);
}

buildChips();
selectPreset(0);
updateHud();
requestAnimationFrame(frame);
