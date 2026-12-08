// Canvas rendering: animated engine cutaway + tachometer.
// Per-frame work is kept cheap: gradients are created once, glows are a
// pre-rendered sprite, and the tach's face/ticks/labels are cached.

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function rr(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function rotBox(x0, y0, x1, y1, ang) {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) {
    const rx = x * c - y * s;
    const ry = x * s + y * c;
    if (rx < minX) minX = rx;
    if (rx > maxX) maxX = rx;
    if (ry < minY) minY = ry;
    if (ry > maxY) maxY = ry;
  }
  return { minX, minY, maxX, maxY };
}

// one small sprite used for every combustion flash
function makeGlowSprite() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 1, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,226,170,0.95)');
  grd.addColorStop(0.25, 'rgba(255,150,60,0.55)');
  grd.addColorStop(0.6, 'rgba(255,90,25,0.2)');
  grd.addColorStop(1, 'rgba(255,60,10,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return c;
}

const GLOW = makeGlowSprite();

function backingScale(rect) {
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  // keep the backing store sane on huge canvases (biggest single perf lever)
  const maxW = 1500;
  if (rect.width * dpr > maxW) dpr = maxW / Math.max(1, rect.width);
  return Math.max(1, dpr);
}

export class EngineView {
  constructor(canvas, sim) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sim = sim;
    this.angle = 0;
    this.w = 1;
    this.h = 1;
    this.resize();
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas.parentElement || canvas);
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = backingScale(rect);
    this.w = Math.max(1, rect.width);
    this.h = Math.max(1, rect.height);
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  draw(dt) {
    const sim = this.sim;
    const p = sim.p;
    const ctx = this.ctx;
    const { w, h } = this;

    if (sim.on || sim.cranking > 0) {
      this.angle = (this.angle + sim.rpm * 6 * dt) % 720;
    }

    ctx.clearRect(0, 0, w, h);

    if (p.layout === 'rotary') this.drawRotary(ctx, w, h, p);
    else this.drawPistons(ctx, w, h, p);
  }

  // ------------------------------------------------ pistons

  drawPistons(ctx, w, h, p) {
    const r = 26;
    const L = 66;
    const bore = 36;
    const spacing = 58;
    const isV = p.layout === 'v';
    const perBank = isV ? p.cylinders / 2 : p.cylinders;
    const half = isV ? (((p.bankAngle || 90) * Math.PI) / 180) / 2 : 0;
    const banks = isV ? [-half, half] : [0];

    const bx0 = -(perBank * spacing) / 2 - bore / 2 - 14;
    const bx1 = (perBank * spacing) / 2 + bore / 2 + 14;
    const by0 = -(L + r + 58);
    const by1 = 40;

    let bb = null;
    for (const a of banks) {
      const b = rotBox(bx0, by0, bx1, by1, a);
      bb = bb
        ? { minX: Math.min(bb.minX, b.minX), minY: Math.min(bb.minY, b.minY),
            maxX: Math.max(bb.maxX, b.maxX), maxY: Math.max(bb.maxY, b.maxY) }
        : b;
    }

    const bw = bb.maxX - bb.minX;
    const bh = bb.maxY - bb.minY;
    const scale = Math.min(w / (bw + 70), h / (bh + 60));
    const ox = w / 2 - ((bb.minX + bb.maxX) / 2) * scale;
    const oy = h / 2 - ((bb.minY + bb.maxY) / 2) * scale;

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    for (let i = banks.length - 1; i >= 0; i--) {
      this.drawBank(ctx, i, perBank, banks[i], p, r, L, bore, spacing);
    }
    this.drawShaft(ctx, perBank, spacing);

    ctx.restore();
  }

  drawShaft(ctx, perBank, spacing) {
    const halfW = ((perBank - 1) * spacing) / 2 + spacing * 0.62;
    rr(ctx, -halfW, -9, halfW * 2, 18, 9);
    ctx.fillStyle = '#5b6a7d';
    ctx.fill();
    ctx.fillStyle = 'rgba(210,228,246,0.14)';
    ctx.fillRect(-halfW + 10, -7, halfW * 2 - 20, 4);
  }

  drawBank(ctx, bankIndex, n, ang, p, r, L, bore, spacing) {
    const rot = this.angle;
    ctx.save();
    ctx.rotate(ang);

    const startX = -((n - 1) * spacing) / 2;
    const topY = -(L + r + 56);
    const bottomY = 36;

    // block
    const bg = ctx.createLinearGradient(0, topY, 0, bottomY);
    bg.addColorStop(0, '#1e2733');
    bg.addColorStop(0.6, '#151c25');
    bg.addColorStop(1, '#0b0f16');
    rr(ctx, startX - bore / 2 - 13, topY, (n - 1) * spacing + bore + 26, bottomY - topY, 13);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(125,155,185,0.16)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // head gasket line
    ctx.strokeStyle = 'rgba(125,155,185,0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(startX - bore / 2 - 9, topY + 20);
    ctx.lineTo(startX - bore / 2 - 9 + (n - 1) * spacing + bore + 18, topY + 20);
    ctx.stroke();

    for (let i = 0; i < n; i++) {
      const x = startX + i * spacing;
      const globalIdx = bankIndex * n + i;
      const aDeg = rot + globalIdx * (720 / p.cylinders);
      const cyc = ((aDeg % 720) + 720) % 720;
      const a = (aDeg * Math.PI) / 180;

      const d = r * Math.cos(a) + Math.sqrt(Math.max(0, L * L - (r * Math.sin(a)) ** 2));
      const pistonY = -d;
      const pinY = -r * Math.cos(a);
      const glow = cyc < 180 ? Math.sin((cyc / 180) * Math.PI) : 0;

      // bore
      rr(ctx, x - bore / 2, topY + 14, bore, -34 - (topY + 14), 6);
      ctx.fillStyle = '#070a0e';
      ctx.fill();

      // combustion flash, clipped to the bore
      if (glow > 0.03) {
        ctx.save();
        ctx.beginPath();
        rr(ctx, x - bore / 2, topY + 14, bore, -34 - (topY + 14), 6);
        ctx.clip();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = glow * 0.9;
        const s = bore * 1.15;
        ctx.drawImage(GLOW, x - s, topY + 26 - s, s * 2, s * 2);
        ctx.restore();
      }

      // rod
      ctx.strokeStyle = '#5f6e80';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, pistonY + 13);
      ctx.lineTo(x, pinY);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(200,220,240,0.16)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 1.5, pistonY + 13);
      ctx.lineTo(x - 1.5, pinY);
      ctx.stroke();

      // piston (flat fills: no per-frame gradients)
      const px = x - bore / 2 + 2;
      const pw = bore - 4;
      rr(ctx, px, pistonY - 15, pw, 30, 4);
      ctx.fillStyle = '#728191';
      ctx.fill();
      ctx.fillStyle = 'rgba(233,244,255,0.16)';
      ctx.fillRect(px + 4, pistonY - 13, pw * 0.3, 26);
      ctx.fillStyle = 'rgba(6,10,16,0.35)';
      ctx.fillRect(px + pw * 0.7, pistonY - 13, pw * 0.3 - 4, 26);
      ctx.strokeStyle = 'rgba(215,232,248,0.24)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // rings
      ctx.strokeStyle = 'rgba(8,12,18,0.85)';
      ctx.lineWidth = 2;
      for (const off of [-9, -4]) {
        ctx.beginPath();
        ctx.moveTo(px + 1, pistonY + off);
        ctx.lineTo(px + pw - 1, pistonY + off);
        ctx.stroke();
      }

      // crank pin
      ctx.beginPath();
      ctx.arc(x, pinY, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#e0a13c';
      ctx.fill();
      ctx.fillStyle = 'rgba(255,236,190,0.55)';
      ctx.beginPath();
      ctx.arc(x - 2, pinY - 2, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  // ------------------------------------------------ rotary

  drawRotary(ctx, w, h, p) {
    const R = 92;
    const gap = 34;
    const n = 2;
    const totalW = n * R * 2 + (n - 1) * gap;
    const scale = Math.min(w / (totalW + 80), h / (R * 2 + 70));

    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.scale(scale, scale);

    const startX = -((n - 1) * (R * 2 + gap)) / 2;
    for (let i = 0; i < n; i++) {
      const cx = startX + i * (R * 2 + gap);
      ctx.save();
      ctx.translate(cx, 0);

      // housing
      const N = 120;
      ctx.beginPath();
      for (let k = 0; k <= N; k++) {
        const t = (k / N) * Math.PI * 2;
        const rad = R * (1 + 0.17 * Math.cos(3 * t));
        const x = Math.cos(t) * rad;
        const y = Math.sin(t) * rad * 0.94;
        k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = '#111a24';
      ctx.fill();
      ctx.strokeStyle = 'rgba(130,165,200,0.28)';
      ctx.lineWidth = 3;
      ctx.stroke();

      // rotor
      const ang = (this.angle / 3 + i * 47) * (Math.PI / 180);
      const Rr = R * 0.58;
      ctx.save();
      ctx.rotate(ang);
      ctx.beginPath();
      for (let k = 0; k <= 3; k++) {
        const t = (k / 3) * Math.PI * 2 - Math.PI / 2;
        const x = Math.cos(t) * Rr;
        const y = Math.sin(t) * Rr;
        if (k === 0) ctx.moveTo(x, y);
        else {
          const pt = ((k - 1) / 3) * Math.PI * 2 - Math.PI / 2;
          const mx = Math.cos(pt + Math.PI / 3) * Rr * 1.28;
          const my = Math.sin(pt + Math.PI / 3) * Rr * 1.28;
          ctx.quadraticCurveTo(mx, my, x, y);
        }
      }
      ctx.closePath();
      ctx.fillStyle = '#3b4756';
      ctx.fill();
      ctx.strokeStyle = 'rgba(220,236,250,0.3)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // apex seals
      ctx.fillStyle = '#ffcf7a';
      for (let k = 0; k < 3; k++) {
        const t = (k / 3) * Math.PI * 2 - Math.PI / 2;
        ctx.beginPath();
        ctx.arc(Math.cos(t) * Rr, Math.sin(t) * Rr, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // combustion pulse
      const pulse = Math.max(0, Math.sin(this.angle * (Math.PI / 180) * 3 + i));
      if (pulse > 0.55) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = (pulse - 0.55) * 1.6;
        const s = Rr * 0.9;
        ctx.drawImage(GLOW, Rr * 0.5 - s, -Rr * 0.7 - s, s * 2, s * 2);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }

      ctx.restore();

      // eccentric shaft hub
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fillStyle = '#d99a34';
      ctx.fill();

      ctx.restore();
    }

    ctx.restore();
  }
}

// ------------------------------------------------ tachometer

export class Tachometer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.static = document.createElement('canvas');
    this.w = 1;
    this.h = 1;
    this.dpr = 1;
    this.cacheKey = '';
    this.resize();
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas.parentElement || canvas);
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = backingScale(rect);
    this.w = Math.max(1, rect.width);
    this.h = Math.max(1, rect.height);
    this.dpr = dpr;
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.cacheKey = '';
  }

  geom() {
    const cx = this.w / 2;
    const cy = this.h / 2 + this.h * 0.015;
    const R = Math.min(this.w, this.h) * 0.44;
    return { cx, cy, R, a0: Math.PI * 0.75, sweep: Math.PI * 1.5 };
  }

  // face, ticks, numbers, redline band: only rebuilt on resize / preset change
  buildStatic(redline, maxRpm, on) {
    const key = redline + ':' + maxRpm + ':' + (on ? 1 : 0) + ':' + Math.round(this.w);
    if (key === this.cacheKey) return;
    this.cacheKey = key;

    const c = this.static;
    c.width = this.canvas.width;
    c.height = this.canvas.height;
    const ctx = c.getContext('2d');
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);

    const { cx, cy, R, a0, sweep } = this.geom();
    const angFor = (v) => a0 + sweep * clamp(v / maxRpm, 0, 1);

    // face + rim
    const face = ctx.createRadialGradient(cx, cy - R * 0.4, R * 0.1, cx, cy, R * 1.1);
    face.addColorStop(0, '#18202a');
    face.addColorStop(1, '#080b10');
    ctx.beginPath();
    ctx.arc(cx, cy, R * 1.06, 0, Math.PI * 2);
    ctx.fillStyle = face;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // track
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.88, a0, a0 + sweep);
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = R * 0.06;
    ctx.stroke();

    // redline band
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.88, angFor(redline), a0 + sweep);
    ctx.strokeStyle = on ? 'rgba(255,59,48,0.75)' : 'rgba(255,59,48,0.3)';
    ctx.lineWidth = R * 0.06;
    ctx.stroke();

    // ticks + numbers (minor ticks every 500 so the labels land on 1000s)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 ' + Math.round(R * 0.155) + 'px ui-monospace, Menlo, monospace';
    for (let v = 0; v <= maxRpm + 1; v += 500) {
      const a = angFor(v);
      const major = v % 1000 === 0;
      const r1 = R * (major ? 0.66 : 0.72);
      const r2 = R * 0.8;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
      ctx.strokeStyle = v >= redline ? 'rgba(255,90,80,0.9)' : 'rgba(200,220,240,0.45)';
      ctx.lineWidth = major ? 2.2 : 1.2;
      ctx.stroke();

      if (major) {
        const rt = R * 0.56;
        ctx.fillStyle = v >= redline ? 'rgba(255,130,120,0.98)' : 'rgba(214,229,243,0.85)';
        ctx.fillText(String(v / 1000), cx + Math.cos(a) * rt, cy + Math.sin(a) * rt);
      }
    }
  }

  draw(rpm, redline, maxRpm, boost, maxBoost, cutting, on) {
    const ctx = this.ctx;
    const { w, h } = this;
    ctx.clearRect(0, 0, w, h);
    if (w < 40 || h < 40) return;

    this.buildStatic(redline, maxRpm, on);
    ctx.drawImage(this.static, 0, 0, w, h);

    const { cx, cy, R, a0, sweep } = this.geom();
    const angFor = (v) => a0 + sweep * clamp(v / maxRpm, 0, 1);
    const frac = clamp(rpm / maxRpm, 0, 1);

    // live progress arc
    if (frac > 0.002) {
      const grd = ctx.createLinearGradient(cx - R, cy, cx + R, cy);
      grd.addColorStop(0, '#3ad6ff');
      grd.addColorStop(0.6, '#ffb020');
      grd.addColorStop(1, '#ff3b30');
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.88, a0, angFor(rpm));
      ctx.strokeStyle = grd;
      ctx.lineWidth = R * 0.06;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.lineCap = 'butt';
    }

    // boost arc
    if (maxBoost > 0) {
      const br = R * 0.4;
      ctx.beginPath();
      ctx.arc(cx, cy, br, a0 + 0.14, a0 + sweep - 0.14);
      ctx.strokeStyle = 'rgba(255,255,255,0.05)';
      ctx.lineWidth = R * 0.035;
      ctx.stroke();
      const bf = clamp(boost / maxBoost, 0, 1);
      if (bf > 0.005) {
        ctx.beginPath();
        ctx.arc(cx, cy, br, a0 + 0.14, a0 + 0.14 + (sweep - 0.28) * bf);
        ctx.strokeStyle = 'rgba(58,214,255,' + (0.5 + 0.5 * bf) + ')';
        ctx.lineWidth = R * 0.035;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.lineCap = 'butt';
      }
    }

    // needle: one soft halo + one solid blade (no shadowBlur: expensive)
    const na = angFor(rpm);
    const len = R * 0.82;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(na);
    ctx.fillStyle = cutting ? 'rgba(255,70,55,0.28)' : 'rgba(255,120,40,0.22)';
    ctx.beginPath();
    ctx.moveTo(-R * 0.12, -R * 0.045);
    ctx.lineTo(len, -R * 0.02);
    ctx.lineTo(len, R * 0.02);
    ctx.lineTo(-R * 0.12, R * 0.045);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = cutting ? '#ff5c4d' : '#ff8a3d';
    ctx.beginPath();
    ctx.moveTo(-R * 0.12, -R * 0.022);
    ctx.lineTo(len, -R * 0.008);
    ctx.lineTo(len, R * 0.008);
    ctx.lineTo(-R * 0.12, R * 0.022);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // hub
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.07, 0, Math.PI * 2);
    ctx.fillStyle = '#0c1116';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,150,60,0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // label
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 ' + Math.round(R * 0.095) + 'px ui-monospace, Menlo, monospace';
    ctx.fillStyle = 'rgba(140,155,175,0.8)';
    ctx.fillText('x1000 r/min', cx, cy + R * 0.26);
  }
}
