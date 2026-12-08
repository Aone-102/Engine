// Engine presets + simplified powertrain simulation.

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;

export const PRESETS = [
  {
    id: 'i4turbo',
    name: '2.0 터보 I4',
    short: '2.0 I4',
    tag: '직렬 4기통 · 터보',
    sub: 'INLINE-4 / TURBOCHARGED',
    layout: 'inline',
    cylinders: 4,
    idle: 800,
    redline: 6800,
    torque: [
      [0, 140], [1000, 220], [1500, 300], [2000, 350], [2800, 360],
      [4000, 340], [5000, 310], [6000, 265], [6800, 215],
    ],
    turbo: { maxBoost: 1.1, spool: 1600, full: 3000 },
    gears: [3.6, 2.15, 1.5, 1.15, 0.9, 0.72],
    finalDrive: 3.7,
    mass: 1450,
    wheelRadius: 0.32,
    cdA: 0.68,
    efficiency: 0.9,
    sound: {
      mainGain: 0.2,
      harmonic: [1, 0.5, 0.3, 0.2, 0.13, 0.09, 0.06, 0.04, 0.03],
      sub: 0.18, bright: 0.3, noise: 0.16,
      drive: 2.4, lpBase: 340, lpRange: 3200, res: 200,
    },
  },
  {
    id: 'v8',
    name: '5.0 V8',
    short: '5.0 V8',
    tag: 'V8 크로스플레인 · NA',
    sub: 'V8 CROSSPLANE / NATURALLY ASPIRATED',
    layout: 'v',
    bankAngle: 90,
    cylinders: 8,
    idle: 620,
    redline: 7000,
    torque: [
      [0, 300], [800, 400], [1500, 470], [2500, 510], [3500, 525],
      [4500, 530], [5500, 510], [6500, 450], [7000, 410],
    ],
    turbo: null,
    gears: [3.2, 2.0, 1.4, 1.0, 0.78, 0.62],
    finalDrive: 3.55,
    mass: 1750,
    wheelRadius: 0.34,
    cdA: 0.72,
    efficiency: 0.88,
    sound: {
      mainGain: 0.22,
      harmonic: [1, 0.7, 0.55, 0.4, 0.3, 0.22, 0.15, 0.1, 0.07, 0.05, 0.03],
      sub: 0.5, bright: 0.22, noise: 0.12,
      drive: 3.0, lpBase: 240, lpRange: 2600, res: 150,
    },
  },
  {
    id: 'v12',
    name: '6.5 V12',
    short: '6.5 V12',
    tag: 'V12 · 하이레브 NA',
    sub: 'V12 / HIGH-REV NA',
    layout: 'v',
    bankAngle: 60,
    cylinders: 12,
    idle: 900,
    redline: 8600,
    torque: [
      [0, 320], [1500, 420], [2500, 480], [3500, 520], [4500, 545],
      [5500, 555], [6500, 540], [7500, 505], [8600, 460],
    ],
    turbo: null,
    gears: [3.4, 2.2, 1.6, 1.25, 1.0, 0.82],
    finalDrive: 3.7,
    mass: 1600,
    wheelRadius: 0.33,
    cdA: 0.66,
    efficiency: 0.9,
    sound: {
      mainGain: 0.18,
      harmonic: [0.8, 0.55, 0.45, 0.4, 0.36, 0.33, 0.3, 0.27, 0.24, 0.21, 0.18, 0.15, 0.12, 0.1, 0.08],
      sub: 0.12, bright: 0.45, noise: 0.14,
      drive: 2.2, lpBase: 500, lpRange: 4200, res: 260,
    },
  },
  {
    id: 'diesel',
    name: '1.9 TDI',
    short: '1.9 TDI',
    tag: '직렬 4기통 디젤 · 터보',
    sub: 'INLINE-4 DIESEL / TURBOCHARGED',
    layout: 'inline',
    cylinders: 4,
    idle: 820,
    redline: 4600,
    torque: [
      [0, 150], [1000, 240], [1500, 310], [1900, 330], [2600, 325],
      [3400, 290], [4200, 230], [4600, 200],
    ],
    turbo: { maxBoost: 1.3, spool: 1300, full: 2200 },
    gears: [3.8, 2.1, 1.35, 0.97, 0.76],
    finalDrive: 3.4,
    mass: 1500,
    wheelRadius: 0.32,
    cdA: 0.7,
    efficiency: 0.88,
    sound: {
      mainGain: 0.24,
      harmonic: [1, 0.45, 0.62, 0.3, 0.42, 0.2, 0.28, 0.14, 0.2, 0.1, 0.13],
      sub: 0.25, bright: 0.35, noise: 0.3,
      drive: 4.2, lpBase: 260, lpRange: 2200, res: 170,
    },
  },
  {
    id: 'rotary',
    name: '13B 로터리',
    short: '13B',
    tag: '2로터 · NA',
    sub: 'TWIN-ROTOR WANKEL / NA',
    layout: 'rotary',
    cylinders: 6,
    pulsesPerRev: 6,
    idle: 950,
    redline: 9000,
    torque: [
      [0, 110], [2000, 160], [4000, 190], [6000, 195], [7500, 180], [9000, 150],
    ],
    turbo: null,
    gears: [3.4, 2.1, 1.45, 1.1, 0.9, 0.75],
    finalDrive: 4.1,
    mass: 1150,
    wheelRadius: 0.31,
    cdA: 0.55,
    efficiency: 0.88,
    sound: {
      mainGain: 0.19,
      harmonic: [0.9, 0.4, 0.55, 0.3, 0.5, 0.25, 0.42, 0.2, 0.34, 0.16, 0.28, 0.12, 0.2, 0.1],
      sub: 0.15, bright: 0.55, noise: 0.16,
      drive: 2.8, lpBase: 600, lpRange: 4800, res: 300,
    },
  },
];

export function torqueAt(preset, rpm) {
  const c = preset.torque;
  if (rpm <= c[0][0]) return c[0][1];
  for (let i = 1; i < c.length; i++) {
    if (rpm <= c[i][0]) {
      const [r0, t0] = c[i - 1];
      const [r1, t1] = c[i];
      return lerp(t0, t1, (rpm - r0) / (r1 - r0));
    }
  }
  return c[c.length - 1][1];
}

const TWO_PI = Math.PI * 2;

export class Sim {
  constructor(preset) {
    this.pops = [];
    this.auto = true;
    this.setPreset(preset);
  }

  setPreset(preset) {
    this.p = preset;
    if (this.auto === undefined) this.auto = true;
    this.maxRpm = Math.ceil(preset.redline / 1000) * 1000;
    this.pulsesPerRev = preset.pulsesPerRev || preset.cylinders / 2;
    this.rpm = 0;
    this.speed = 0;
    this.gear = 1;
    this.throttle = 0;
    this.pedal = 0;
    this.brake = 0;
    this.brakePedal = 0;
    this.boost = 0;
    this.on = false;
    this.cranking = 0;
    this.cutting = false;
    this.shiftTimer = 0;
    this.popTimer = 0;
    this.angle = 0;
    this.time = 0;
    this.torqueOut = 0;
    this.boostFactor = 1;
  }

  start() {
    if (this.on || this.cranking > 0) return;
    this.rpm = 0;
    this.cranking = 0.8;
    this.on = false;
  }

  stop() {
    this.on = false;
    this.cranking = 0;
  }

  shift(dir) {
    if (this.shiftTimer > 0) return;
    const target = clamp(this.gear + dir, 0, this.p.gears.length);
    if (target === this.gear) return;
    if (dir < 0 && target > 0) {
      const ratio = this.p.gears[target - 1] * this.p.finalDrive;
      const wheelRpm = (this.speed / (TWO_PI * this.p.wheelRadius)) * 60;
      if (wheelRpm * ratio > this.p.redline * 1.03) return; // over-rev protection
    }
    this.gear = target;
    this.shiftTimer = 0.2;
    if (dir > 0 && this.rpm > this.p.redline * 0.7) pushPop(this, 0.7);
  }

  update(dt) {
    dt = Math.min(dt, 0.05);
    this.time += dt;
    const p = this.p;

    this.throttle += (this.pedal - this.throttle) * Math.min(1, dt * 14);
    if (this.throttle < 0.002) this.throttle = 0;
    this.brake += (this.brakePedal - this.brake) * Math.min(1, dt * 20);
    if (this.brake < 0.002) this.brake = 0;
    if (this.shiftTimer > 0) this.shiftTimer -= dt;
    if (this.popTimer > 0) this.popTimer -= dt;

    // ---- cranking / off ----
    if (this.cranking > 0) {
      this.cranking -= dt;
      this.rpm = 250 + Math.sin(this.time * 42) * 70 + Math.random() * 40;
      this.boost *= 0.9;
      this.cutting = false;
      if (this.cranking <= 0) {
        this.on = true;
        this.rpm = p.idle * 1.25;
      }
      this.angle = (this.angle + this.rpm * 6 * dt) % 720;
      maybePop(this, dt);
      return;
    }

    if (!this.on) {
      this.rpm = Math.max(0, this.rpm - 1400 * dt);
      this.speed = Math.max(0, this.speed - 6 * dt);
      this.boost *= 0.85;
      this.throttle *= 0.9;
      this.cutting = false;
      this.torqueOut = 0;
      this.angle = (this.angle + this.rpm * 6 * dt) % 720;
      return;
    }

    // ---- boost ----
    if (p.turbo) {
      const spool = clamp((this.rpm - p.turbo.spool) / (p.turbo.full - p.turbo.spool), 0, 1);
      const target = p.turbo.maxBoost * this.throttle * spool;
      const rate = target > this.boost ? 3.0 : 6.5;
      this.boost += (target - this.boost) * Math.min(1, dt * rate);
    } else {
      this.boost *= 0.9;
    }
    // the torque curve already includes boost, so this only adds the top-end kick
    this.boostFactor = 1 + (p.turbo ? this.boost * 0.18 : 0);

    // ---- drivetrain state ----
    const ratio = this.gear > 0 ? p.gears[this.gear - 1] * p.finalDrive : 0;
    const wheelRpm = (this.speed / (TWO_PI * p.wheelRadius)) * 60;
    const rpmWheels = wheelRpm * ratio;

    // ---- rpm target ----
    let rpmTarget;
    if (ratio === 0) {
      rpmTarget = p.idle + this.throttle * (p.redline * 0.97 - p.idle);
    } else {
      const slip = 1 - clamp((rpmWheels - p.idle) / (p.idle * 2.2), 0, 1);
      rpmTarget = Math.max(p.idle * 0.92, rpmWheels) + slip * this.throttle * p.idle * 1.5;
    }
    rpmTarget = clamp(rpmTarget, 0, p.redline * 1.005);

    const wasCutting = this.cutting;
    this.cutting = this.on && this.rpm >= p.redline * 0.995;
    if (this.cutting) rpmTarget = Math.min(rpmTarget, p.redline * 0.95);
    if (this.cutting && !wasCutting) pushPop(this, 0.45);

    const tau = rpmTarget > this.rpm ? 0.055 : 0.16;
    this.rpm += (rpmTarget - this.rpm) * (1 - Math.exp(-dt / tau));

    // ---- torque to the wheels ----
    let tq = torqueAt(p, this.rpm) * this.throttle * this.boostFactor;
    if (this.cutting) tq *= 0.03;
    if (this.shiftTimer > 0.05) tq *= 0.12;
    this.torqueOut = tq;

    let force = 0;
    if (ratio > 0) {
      force = (tq * ratio * p.efficiency) / p.wheelRadius;
      if (this.throttle < 0.08) {
        force -= ((14 + this.rpm * 0.022) * ratio * 0.35) / p.wheelRadius;
      }
    }
    // rolling + aero drag always act, in any gear
    force -= p.mass * 9.81 * 0.014 + 0.5 * 1.2 * p.cdA * this.speed * this.speed;
    // brakes: up to ~0.95 g, and they work in neutral too
    if (this.brake > 0.005) force -= p.mass * 9.81 * 0.95 * this.brake;

    let nextSpeed = Math.max(0, this.speed + (force / p.mass) * dt);
    if (this.brake > 0.02) {
      // a pressed brake can only ever slow the car down, never let it creep
      const stopDelta = 9.81 * 0.95 * this.brake * dt;
      nextSpeed = Math.min(nextSpeed, Math.max(0, this.speed - stopDelta));
    }
    this.speed = nextSpeed;

    if (ratio > 0) {
      // a gear can only pull the car up to its rev limit
      const circumference = TWO_PI * p.wheelRadius;
      const maxSpeed = ((p.redline / ratio) * circumference) / 60;
      if (this.speed > maxSpeed) {
        this.speed = maxSpeed + (this.speed - maxSpeed) * Math.max(0, 1 - dt * 8);
      }
    }

    // ---- gearbox ----
    if (this.auto && ratio > 0 && this.shiftTimer <= 0) {
      if (this.rpm > p.redline * 0.97 && this.gear < p.gears.length) this.shift(1);
      else if (this.rpm < p.idle * 1.8 && this.gear > 1 && this.throttle < 0.6) this.shift(-1);
    }

    maybePop(this, dt);
    this.angle = (this.angle + this.rpm * 6 * dt) % 720;
  }
}

// pops are rate limited so a bouncing limiter cannot flood the queue
function pushPop(sim, strength) {
  if (sim.popTimer > 0) return;
  sim.popTimer = 0.07;
  if (sim.pops.length < 6) sim.pops.push({ s: strength });
}

// overrun (deceleration) crackle
function maybePop(sim, dt) {
  const p = sim.p;
  if (sim.throttle > 0.08) return;
  if (sim.rpm < 2600) return;
  if (p.id === 'diesel') return;
  const chance = dt * (p.sound.noise > 0.2 ? 6 : 4);
  if (Math.random() < chance) pushPop(sim, 0.4 + Math.random() * 0.4);
}
