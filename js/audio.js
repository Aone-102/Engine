// Procedural engine sound: firing-frequency oscillator banks + noise + waveshaping.
// The tone follows rpm / throttle / boost, so it behaves like an engine instead of a loop.

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function makeNoise(ctx, seconds = 2) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = last * 0.72 + white * 0.28;
    d[i] = clamp(last * 2.2, -1, 1);
  }
  return buf;
}

function distortionCurve(amount = 3, n = 2048) {
  const curve = new Float32Array(n);
  const k = Math.tanh(amount);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * amount) / k;
  }
  return curve;
}

function periodicWave(ctx, harmonics, seed = 0) {
  const n = harmonics.length;
  const real = new Float32Array(n + 1);
  const imag = new Float32Array(n + 1);
  for (let i = 1; i <= n; i++) {
    const a = harmonics[i - 1];
    const ph = (i * seed) % (Math.PI * 2);
    imag[i] = a * Math.cos(ph);
    real[i] = a * Math.sin(ph);
  }
  return ctx.createPeriodicWave(real, imag);
}

export class EngineAudio {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.volume = 0.7;
    this.muted = false;
    this.preset = null;
  }

  setMuted(v) {
    this.muted = !!v;
  }

  async init(preset) {
    this.preset = preset;
    if (this.ctx) {
      await this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.noiseBuf = makeNoise(ctx, 2);
    this.build(preset);
    if (ctx.state === 'suspended') await ctx.resume();
  }

  build(preset) {
    const ctx = this.ctx;
    const S = preset.sound;

    // ---------- master ----------
    const master = ctx.createGain();
    master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -22;
    comp.knee.value = 20;
    comp.ratio.value = 5;
    comp.attack.value = 0.004;
    comp.release.value = 0.22;
    master.connect(comp);
    comp.connect(ctx.destination);
    this.master = master;

    // ---------- engine chain ----------
    this.bus = ctx.createGain();
    this.drive = ctx.createGain();
    this.drive.gain.value = S.drive;

    const shaper = ctx.createWaveShaper();
    shaper.curve = distortionCurve(3.2);
    shaper.oversample = '2x';

    this.lp = ctx.createBiquadFilter();
    this.lp.type = 'lowpass';
    this.lp.frequency.value = 1200;
    this.lp.Q.value = 0.8;

    const res = ctx.createBiquadFilter();
    res.type = 'peaking';
    res.frequency.value = S.res || 200;
    res.Q.value = 1.1;
    res.gain.value = 5;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 38;

    this.cut = ctx.createGain();
    this.cut.gain.value = 1;

    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;

    this.bus.connect(this.drive);
    this.drive.connect(shaper);
    shaper.connect(res);
    res.connect(this.lp);
    this.lp.connect(hp);
    hp.connect(this.engineGain);
    this.engineGain.connect(this.cut);
    this.cut.connect(master);

    // ---------- rev limiter flutter ----------
    const lfo = ctx.createOscillator();
    lfo.type = 'square';
    lfo.frequency.value = preset.id === 'rotary' ? 30 : 24;
    this.lfoGain = ctx.createGain();
    this.lfoGain.gain.value = 0;
    lfo.connect(this.lfoGain);
    this.lfoGain.connect(this.cut.gain);
    lfo.start();

    // ---------- firing-frequency oscillators ----------
    this.oscMain = ctx.createOscillator();
    this.oscMain.setPeriodicWave(periodicWave(ctx, S.harmonic, 0.7));
    this.mainGain = ctx.createGain();
    this.mainGain.gain.value = 0;
    this.oscMain.connect(this.mainGain);
    this.mainGain.connect(this.bus);

    this.oscSub = ctx.createOscillator();
    this.oscSub.setPeriodicWave(periodicWave(ctx, [1, 0.5, 0.25, 0.12], 0.3));
    this.subGain = ctx.createGain();
    this.subGain.gain.value = 0;
    this.oscSub.connect(this.subGain);
    this.subGain.connect(this.bus);

    this.oscBright = ctx.createOscillator();
    this.oscBright.setPeriodicWave(periodicWave(ctx, [1, 0.7, 0.55, 0.45, 0.35, 0.3, 0.25, 0.2], 1.3));
    this.brightGain = ctx.createGain();
    this.brightGain.gain.value = 0;
    this.oscBright.connect(this.brightGain);
    this.brightGain.connect(this.bus);

    // ---------- intake / exhaust air noise ----------
    this.noiseSrc = ctx.createBufferSource();
    this.noiseSrc.buffer = this.noiseBuf;
    this.noiseSrc.loop = true;
    this.noiseBP = ctx.createBiquadFilter();
    this.noiseBP.type = 'bandpass';
    this.noiseBP.frequency.value = 900;
    this.noiseBP.Q.value = 0.8;
    this.noiseGain = ctx.createGain();
    this.noiseGain.gain.value = 0;
    this.noiseSrc.connect(this.noiseBP);
    this.noiseBP.connect(this.noiseGain);
    this.noiseGain.connect(this.bus);

    // ---------- turbo ----------
    if (preset.turbo) {
      this.turboSrc = ctx.createBufferSource();
      this.turboSrc.buffer = this.noiseBuf;
      this.turboSrc.loop = true;
      this.turboBP = ctx.createBiquadFilter();
      this.turboBP.type = 'bandpass';
      this.turboBP.frequency.value = 1800;
      this.turboBP.Q.value = 6;
      this.turboGain = ctx.createGain();
      this.turboGain.gain.value = 0;
      this.turboSrc.connect(this.turboBP);
      this.turboBP.connect(this.turboGain);
      this.turboGain.connect(this.bus);

      this.whistle = ctx.createOscillator();
      this.whistle.type = 'sine';
      this.whistle.frequency.value = 2400;
      this.whistleGain = ctx.createGain();
      this.whistleGain.gain.value = 0;
      this.whistle.connect(this.whistleGain);
      this.whistleGain.connect(this.bus);

      this.turboSrc.start(0, 1.0);
      this.whistle.start();
    }

    this.oscMain.start();
    this.oscSub.start();
    this.oscBright.start();
    this.noiseSrc.start();
    this.ready = true;
  }

  setVolume(v) {
    this.volume = clamp(v, 0, 1);
  }

  pop(strength = 0.6) {
    if (!this.ready) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.playbackRate.value = 0.7 + Math.random() * 0.7;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 110 + Math.random() * 420;
    bp.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.9 * strength, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 0.09 + Math.random() * 0.09);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.bus);
    src.start(now, Math.random() * 1.5);
    src.stop(now + 0.3);
  }

  update(state) {
    const pops = state.pops ? state.pops.slice() : [];
    if (state.pops) state.pops.length = 0;
    if (!this.ready) return;

    const ctx = this.ctx;
    const t = ctx.currentTime;
    const p = this.preset;
    const S = p.sound;
    const rpm = Math.max(0, state.rpm);
    const fire = Math.max(7, (rpm / 60) * this.pulsesPerRev());
    const norm = clamp(rpm / p.redline, 0, 1);
    const thr = state.throttle;
    const on = !!state.on;

    this.oscMain.frequency.setTargetAtTime(fire, t, 0.03);
    this.oscSub.frequency.setTargetAtTime(fire * 0.5, t, 0.03);
    this.oscBright.frequency.setTargetAtTime(fire * 2.02, t, 0.03);

    const load = 0.32 + 0.68 * thr;
    const g = S.mainGain * load * (0.55 + 0.45 * norm) * (on ? 1 : 0.15);
    this.mainGain.gain.setTargetAtTime(g, t, 0.05);
    this.subGain.gain.setTargetAtTime(g * S.sub * load, t, 0.05);
    this.brightGain.gain.setTargetAtTime(
      g * S.bright * (0.15 + norm * norm * 1.9) * (0.35 + 0.65 * thr), t, 0.05
    );
    this.noiseGain.gain.setTargetAtTime(
      S.noise * (0.3 + 0.7 * thr) * (0.45 + norm * 0.75) * (on ? 1 : 0.2), t, 0.05
    );
    this.noiseBP.frequency.setTargetAtTime(500 + rpm * 0.5 + thr * 900, t, 0.05);

    this.drive.gain.setTargetAtTime(S.drive + thr * 1.6 + (state.boost || 0) * 2.0, t, 0.05);
    this.lp.frequency.setTargetAtTime(
      clamp(S.lpBase + norm * S.lpRange + thr * 1400, 200, 16000), t, 0.05
    );

    if (p.turbo) {
      const b = clamp((state.boost || 0) / p.turbo.maxBoost, 0, 1);
      this.turboBP.frequency.setTargetAtTime(1400 + b * 4200, t, 0.05);
      this.turboGain.gain.setTargetAtTime(b * 0.15, t, 0.06);
      this.whistle.frequency.setTargetAtTime(1800 + b * 3600, t, 0.06);
      this.whistleGain.gain.setTargetAtTime(b * b * 0.03, t, 0.08);
    }

    if (state.cutting) {
      this.lfoGain.gain.setTargetAtTime(0.55, t, 0.01);
      this.cut.gain.setTargetAtTime(0.72, t, 0.01);
    } else {
      this.lfoGain.gain.setTargetAtTime(0, t, 0.06);
      this.cut.gain.setTargetAtTime(1, t, 0.06);
    }

    this.engineGain.gain.setTargetAtTime(on ? 0.9 : 0.35, t, 0.09);
    const base = this.muted ? 0 : this.volume;
    const vol = on ? base : base * (rpm > 80 ? 0.3 : 0.12);
    this.master.gain.setTargetAtTime(vol, t, 0.12);

    if (on) for (const pop of pops) this.pop(pop.s);
  }

  pulsesPerRev() {
    const p = this.preset;
    return p.pulsesPerRev || p.cylinders / 2;
  }

  dispose() {
    if (!this.ctx) return;
    try { this.ctx.close(); } catch (e) { /* already closed */ }
    this.ctx = null;
    this.ready = false;
  }
}
