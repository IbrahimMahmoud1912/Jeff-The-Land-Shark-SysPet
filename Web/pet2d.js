/* Dune the Sand Shark — stickman style (2D canvas).
 * A jointed stick figure with a shark head. Every mood is a pose function of time;
 * the controller blends between them so mood changes ease in. */

const MOODS = ["Happy", "Tired", "Hungry", "Feverish", "Scared", "Worried", "Bored", "Sleeping"];

const NEUTRAL = {
  x: 0, hop: 0, lean: 0, face: 1, headPitch: 0, lie: 0, shiver: 0, breath: 0,
  jaw: 0, eyeClose: 0, pupil: 1, lookX: 0, lookY: 0, browTilt: 0, browY: 0, smile: 0.3, tongue: 0, blush: 0,
  tail1: 0, tail2: 0,
  a1: 0.1, a1e: 0.15, a2: -0.1, a2e: 0.15, l1: 0, l1k: 0.05, r1: 0, r1k: 0.05,
  tintAmt: 0, tr: 1, tg: 1, tb: 1,
  vFish: 0, vThermo: 0, vSteam: 0, vZzz: 0, vBang: 0, vSweat: 0, vHearts: 0, vBlanket: 0, vCap: 0, vDrool: 0, vBubble: 0
};
const KEYS = Object.keys(NEUTRAL);
// Night / dream settings: while Jeff sleeps at night, his dream bubble plays these moods one after another.
const DREAM_ORDER = ["Happy", "Hungry", "Tired", "Worried", "Feverish", "Scared", "Bored"];
const DREAM_SECS = 6;   // seconds per dream mood
const P = (o) => Object.assign({}, NEUTRAL, o);
const bump = (x, a, b) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
const faceDir = (v) => Math.tanh(v * 5);

const POSES = {
  Happy: (t) => {
    const s = Math.sin(t * 4.5), b = Math.abs(s);
    return P({
      hop: b * 46, lean: -0.05, headPitch: -0.12, breath: Math.sin(t * 6) * 0.02,
      jaw: 0.5 + Math.sin(t * 3) * 0.1, smile: 1, tongue: 0.3, pupil: 1.15, browY: -2, blush: 0.8,
      tail1: 0.2 + Math.sin(t * 9) * 0.5, tail2: Math.sin(t * 9 - 1.2) * 0.5,
      a1: -2.3 + Math.sin(t * 9) * 0.3, a1e: -0.5, a2: -2.0 - Math.sin(t * 9) * 0.3, a2e: -0.8,
      l1: s * 0.3, l1k: 0.15 + b * 0.5 * 0.5, r1: -s * 0.3, r1k: 0.15 + (1 - b) * 0.25,
      lookX: Math.sin(t * 1.3) * 0.3, tintAmt: 0.25, tr: 0.7, tg: 1, tb: 1, vHearts: 1
    });
  },
  Tired: (t) => {
    const c = (t % 8) / 8, yawn = bump(c, 0.05, 0.12) * (1 - bump(c, 0.25, 0.32));
    return P({
      x: Math.sin(t * 0.8) * 8, lean: 0.3 + Math.sin(t * 1.4) * 0.02, headPitch: 0.5 - yawn * 0.8, breath: Math.sin(t * 1.4) * 0.05,
      eyeClose: Math.max(0.55 + 0.25 * Math.sin(t * 0.9), yawn), pupil: 0.9, browTilt: 0.3, browY: 2,
      jaw: yawn * 0.95 + 0.03, smile: -0.25, tail1: -0.6 + Math.sin(t * 1.2) * 0.1, tail2: -0.3,
      a1: 0.15 + Math.sin(t * 1.4) * 0.05, a1e: 0.1, a2: -0.2, a2e: 0.1,
      l1: 0.3, l1k: 0.7, r1: -0.15, r1k: 0.6,
      tintAmt: 0.45, tr: 0.62, tg: 0.72, tb: 0.9, vSweat: 0.5
    });
  },
  Hungry: (t) => {
    const fx = Math.sin(t * 1.8), chomp = Math.max(0, Math.sin(t * 5.5));
    return P({
      x: fx * 20, hop: Math.abs(Math.sin(t * 3)) * 10, lean: 0.17, headPitch: -0.05, breath: Math.sin(t * 5) * 0.025,
      jaw: 0.1 + chomp * 0.45, smile: 0.4, tongue: 0.4 + 0.3 * Math.sin(t * 3), pupil: 1.3, lookX: fx * 0.5, lookY: 0.1, browTilt: 0.25, browY: -2,
      tail1: Math.sin(t * 8) * 0.4, tail2: Math.sin(t * 8 - 1) * 0.4,
      a1: 1.5 + Math.sin(t * 3) * 0.15, a1e: 0.2, a2: 1.3 - Math.sin(t * 3) * 0.15, a2e: 0.25,
      l1: Math.sin(t * 6) * 0.3, l1k: 0.2, r1: -Math.sin(t * 6) * 0.3, r1k: 0.2,
      tintAmt: 0.3, tr: 1, tg: 0.78, tb: 0.5, vFish: 1, vDrool: 1
    });
  },
  Feverish: (t) => P({
    x: Math.sin(t * 2.4) * 60, face: faceDir(Math.cos(t * 2.4)), lean: 0.12 + Math.sin(t * 3) * 0.1, headPitch: 0.15 + Math.sin(t * 3) * 0.12,
    shiver: 2, breath: Math.sin(t * 10) * 0.05, eyeClose: 0.35 + Math.sin(t * 2) * 0.12, pupil: 0.8,
    lookX: Math.sin(t * 3) * 0.6, lookY: Math.cos(t * 3) * 0.6, browTilt: 0.45, jaw: 0.4 + Math.sin(t * 10) * 0.1, smile: -0.2, tongue: 0.9, blush: 1,
    tail1: Math.sin(t * 2) * 0.2, tail2: Math.sin(t * 2 - 1) * 0.2,
    a1: Math.sin(t * 3) * 0.5, a1e: 0.2, a2: -Math.sin(t * 3) * 0.5, a2e: 0.2,
    l1: Math.sin(t * 7) * 0.5, l1k: 0.3 + Math.max(0, -Math.sin(t * 7)) * 0.5, r1: -Math.sin(t * 7) * 0.5, r1k: 0.3 + Math.max(0, Math.sin(t * 7)) * 0.5,
    tintAmt: 0.75, tr: 1, tg: 0.4, tb: 0.35, vThermo: 1, vSteam: 1, vSweat: 0.4
  }),
  Scared: (t) => P({
    x: -30, lean: -0.22, headPitch: -0.12, shiver: 4, breath: Math.sin(t * 16) * 0.04,
    eyeClose: -0.3, pupil: 0.45, lookX: Math.sin(t * 7) * 0.4, lookY: 0.1, browTilt: 0.6, browY: -5,
    jaw: 0.3 + Math.sin(t * 30) * 0.12, smile: -0.8, tail1: -1.5, tail2: -0.4,
    a1: 2.3, a1e: 1.0, a2: 2.1, a2e: 0.9, l1: 0.55, l1k: 0.95, r1: 0.3, r1k: 0.8,
    tintAmt: 0.55, tr: 0.85, tg: 0.75, tb: 1, vBang: 1, vSweat: 1
  }),
  Worried: (t) => {
    const w = t * 5.6;
    return P({
      x: Math.sin(t * 1.4) * 110, face: faceDir(Math.cos(t * 1.4)), hop: Math.abs(Math.sin(w)) * 5, lean: 0.12, headPitch: 0.12,
      breath: Math.sin(t * 4) * 0.03, pupil: 0.9, lookX: Math.sin(t * 2.8) * 0.4, lookY: 0.1, browTilt: 0.85, browY: -3,
      jaw: 0.08, smile: -0.55, tail1: -0.25 + Math.sin(t * 2.5) * 0.15, tail2: Math.sin(t * 2.5 - 1) * 0.15,
      a1: 0.95, a1e: 1.5 + Math.sin(t * 8) * 0.2, a2: 0.85, a2e: 1.4 - Math.sin(t * 8) * 0.2,
      l1: Math.sin(w) * 0.5, l1k: 0.2 + Math.max(0, -Math.cos(w)) * 0.6, r1: -Math.sin(w) * 0.5, r1k: 0.2 + Math.max(0, Math.cos(w)) * 0.6,
      tintAmt: 0.5, tr: 1, tg: 0.9, tb: 0.5, vSweat: 1
    });
  },
  Bored: (t) => P({
    x: Math.sin(t * 0.5) * 4, lean: 0.18, headPitch: 0.24, breath: Math.sin(t * 1.8) * 0.03,
    eyeClose: 0.22, pupil: 0.85, lookX: Math.sin(t * 0.7) * 0.7, lookY: 0.25,
    browTilt: -0.15, browY: 1, jaw: 0.02, smile: -0.15,
    tail1: -0.4 + Math.sin(t * 1.1) * 0.08, tail2: -0.2,
    a1: 0.25, a1e: 0.1, a2: -0.15, a2e: 0.1,
    l1: 0.05, l1k: 0.12, r1: -0.05, r1k: 0.12,
    tintAmt: 0.35, tr: 0.75, tg: 0.8, tb: 0.88
  }),
  Sleeping: (t) => P({
    lie: 1, x: 0, breath: Math.sin(t * 1.6) * 0.06, eyeClose: 1, browTilt: 0.1, jaw: 0.1 + Math.sin(t * 1.6) * 0.05, smile: 0.25, blush: 0.3,
    tail1: -1.32 + Math.sin(t * 0.8) * 0.05, tail2: Math.sin(t * 0.8 - 1) * 0.1, a1: 0.02, a1e: 0, a2: -0.02, a2e: 0, l1: 0, l1k: 0, r1: 0, r1k: 0,
    tintAmt: 0.4, tr: 0.65, tg: 0.7, tb: 1, vZzz: 1, vBlanket: 1, vCap: 1, vBubble: 1
  })
};

class SharkPet {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    this.mood = "Happy";
    this.soundEnabled = true;
    this.extraMetricStress = false;
    this.w = {}; MOODS.forEach((m) => (this.w[m] = m === "Happy" ? 1 : 0));
    this.kick = { mood: "Happy", t0: -99 };
    this.blinkAt = 2; this.blinkT = -1;
    this.t0 = performance.now(); this.last = 0; this.audio = null;
    // night + dream state
    this.night = false; this.nightAmt = 0;
    this.dreamMood = null; this.dreamShown = "Happy"; this.dreamAmt = 0; this.dreamT0 = 0;
    this.dreamAbout = "Happy"; this.dreamSeq = DREAM_ORDER; this.onDream = null;            // callback(moodOrNull) so the page can highlight the dreamed mood
    this.mini = null;
    this.stars = Array.from({ length: 70 }, (_, i) => [((i * 97) % 100) / 100, (((i * 53) % 100) / 100) * 0.72, 0.6 + ((i * 31) % 10) / 8, i * 1.7]);
    if (!this.container) return;
    this.canvas = document.createElement("canvas");
    this.canvas.style.cssText = "width:100%;height:100%;display:block";
    this.container.innerHTML = ""; this.container.appendChild(this.canvas);
    this.ctx = this.canvas.getContext("2d");
    this.resize();
    window.addEventListener("resize", () => this.resize());
    if (window.ResizeObserver) new ResizeObserver(() => this.resize()).observe(this.container);
    requestAnimationFrame(() => this.loop());
  }

  resize() {
    const r = this.container.getBoundingClientRect();
    this.W = Math.max(r.width, 300); this.H = Math.max(r.height, 260);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = this.W * this.dpr; this.canvas.height = this.H * this.dpr;
  }

  setMood(m) {
    if (!POSES[m] || m === this.mood) return;
    this.mood = m;
    this.kick = { mood: m, t0: (performance.now() - this.t0) / 1000 };
    if (this.soundEnabled) this.playMoodSound(m);
  }

  setNight(on) { this.night = !!on; }

  setExtraMetricState(n) { this.extraMetricStress = (Number(n) || 0) > (typeof TH !== "undefined" ? TH.files : 1200); }

  playMoodSound(mood) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      if (!this.audio) this.audio = new AC();
      const ctx = this.audio; if (ctx.state === "suspended") ctx.resume();
      const now = ctx.currentTime;
      const tone = (type, freqs, dur, gain, delay = 0) => {
        const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.connect(g); g.connect(ctx.destination);
        const st = now + delay; o.frequency.setValueAtTime(freqs[0][0], st);
        freqs.forEach(([f, d]) => o.frequency.linearRampToValueAtTime(f, st + d));
        g.gain.setValueAtTime(gain, st); g.gain.exponentialRampToValueAtTime(0.001, st + dur); o.start(st); o.stop(st + dur);
      };
      const S = {
        Happy: () => [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone("triangle", [[f, 0]], 0.18, 0.14, i * 0.09)),
        Tired: () => tone("sine", [[330, 0], [260, 0.35], [160, 0.8]], 0.85, 0.16),
        Hungry: () => { tone("sawtooth", [[110, 0], [70, 0.4]], 0.45, 0.12); tone("sawtooth", [[120, 0], [60, 0.4]], 0.45, 0.1, 0.5); },
        Feverish: () => [0, 0.18, 0.36].forEach((d) => tone("sine", [[240, 0], [170, 0.14]], 0.16, 0.14, d)),
        Scared: () => tone("sawtooth", [[900, 0], [1100, 0.1], [420, 0.4]], 0.45, 0.14),
        Worried: () => { tone("triangle", [[440, 0]], 0.18, 0.14); tone("triangle", [[330, 0]], 0.3, 0.14, 0.22); },
        Bored: () => tone("triangle", [[260, 0], [220, 0.35]], 0.4, 0.09),
        Sleeping: () => tone("sine", [[200, 0], [150, 0.5], [120, 1.0]], 1.1, 0.1)
      };
      (S[mood] || (() => {}))();
    } catch (_) {}
  }

  blend(t, dt) {
    const k = 1 - Math.exp(-dt * 3.5); let sum = 0;
    for (const m of MOODS) { this.w[m] += ((m === this.mood ? 1 : 0) - this.w[m]) * k; sum += this.w[m]; }
    const out = {}; KEYS.forEach((key) => (out[key] = 0));
    let tA = 0, tc = [0, 0, 0];
    for (const m of MOODS) {
      const w = this.w[m] / sum; if (w < 0.0005) continue;
      const p = POSES[m](t);
      for (const key of KEYS) out[key] += p[key] * w;
      tA += w * p.tintAmt; tc[0] += w * p.tintAmt * p.tr; tc[1] += w * p.tintAmt * p.tg; tc[2] += w * p.tintAmt * p.tb;
    }
    out.tint = tA; out.tcol = tA > 0.001 ? tc.map((c) => c / tA) : [1, 1, 1];
    if (Math.abs(out.face) < 0.05) out.face = 0.05;
    return out;
  }

  reaction(t) {
    const dt = t - this.kick.t0; if (dt > 2) return { hop: 0, lean: 0 };
    const env = Math.exp(-dt * 3.5), m = this.kick.mood;
    if (m === "Happy" || m === "Scared" || m === "Hungry") return { hop: env * (m === "Scared" ? 70 : 55) * Math.abs(Math.sin(dt * 11)), lean: 0 };
    if (m === "Tired" || m === "Sleeping" || m === "Bored") return { hop: 0, lean: env * 0.15 * Math.sin(Math.min(dt * 3, Math.PI)) };
    return { hop: 0, lean: env * 0.2 * Math.sin(dt * 20) };
  }

  loop() {
    requestAnimationFrame(() => this.loop());
    try {
      const t = (performance.now() - this.t0) / 1000, dt = Math.min(t - this.last, 0.1); this.last = t;
      this.updateDream(t, dt);
      this.draw(this.blend(t, dt), t);
    } catch (e) { console.error("draw error:", e); }
  }

  /* ---------- night + dream ---------- */
  updateDream(t, dt) {
    const k = 1 - Math.exp(-dt * 1.6);
    this.nightAmt += ((this.night ? 1 : 0) - this.nightAmt) * k;
    const dreaming = this.night && this.mood === "Sleeping";
    this.dreamAmt += ((dreaming ? 1 : 0) - this.dreamAmt) * (1 - Math.exp(-dt * 2.5));
    let m = null;
    if (dreaming) {
      // the dream follows the REAL mood computed from the numbers (no random cycling)
      m = DREAM_ORDER.includes(this.dreamAbout) ? this.dreamAbout : "Happy";
      this.dreamShown = m;
    }
    if (m !== this.dreamMood) { this.dreamMood = m; if (this.onDream) this.onDream(m); }
    // advance the little dream-Jeff while the bubble is visible
    if (this.dreamAmt > 0.01) {
      const mini = this.getMini();
      if (mini.mood !== this.dreamShown) { mini.mood = this.dreamShown; mini.kick = { mood: this.dreamShown, t0: t }; }
      mini.draw(mini.blend(t, dt), t);
    }
  }

  getMini() {
    if (!this.mini) {
      const m = Object.create(SharkPet.prototype);
      m.W = 310; m.H = 240; m.dpr = this.dpr || 1;
      m.canvas = document.createElement("canvas");
      m.canvas.width = m.W * m.dpr; m.canvas.height = m.H * m.dpr;
      m.ctx = m.canvas.getContext("2d");
      m.mood = "Happy"; m.w = {}; MOODS.forEach((x) => (m.w[x] = x === "Happy" ? 1 : 0));
      m.kick = { mood: "Happy", t0: -99 }; m.blinkAt = 2; m.blinkT = -1; m.extraMetricStress = false;
      this.mini = m;
    }
    return this.mini;
  }

  drawNightBg(g, W, H, t, s) {
    const a = this.nightAmt;
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, `rgba(4,6,22,${0.94 * a})`); sky.addColorStop(1, `rgba(16,22,58,${0.88 * a})`);
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    for (const [x, y, r, ph] of this.stars) {
      const tw = 0.35 + 0.65 * Math.pow(Math.sin(t * 1.3 + ph), 2);
      g.globalAlpha = a * tw; g.fillStyle = "#e0e7ff"; g.beginPath(); g.arc(x * W, y * H, r * Math.max(0.7, s), 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    // moon with soft glow
    const mx = W * 0.88, my = H * 0.14, mr = 26 * Math.max(0.7, s);
    const glow = g.createRadialGradient(mx, my, mr * 0.6, mx, my, mr * 3);
    glow.addColorStop(0, `rgba(254,243,199,${0.35 * a})`); glow.addColorStop(1, "rgba(254,243,199,0)");
    g.fillStyle = glow; g.beginPath(); g.arc(mx, my, mr * 3, 0, Math.PI * 2); g.fill();
    g.globalAlpha = a; g.fillStyle = "#fef3c7"; g.beginPath(); g.arc(mx, my, mr, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(180,160,110,0.35)";
    [[-0.35, -0.2, 0.22], [0.25, 0.15, 0.3], [-0.1, 0.5, 0.14]].forEach(([dx, dy, dr]) => { g.beginPath(); g.arc(mx + dx * mr, my + dy * mr, dr * mr, 0, Math.PI * 2); g.fill(); });
    g.globalAlpha = 1;
  }

  drawDream(g, t, hc, s) {
    const a = this.dreamAmt; if (a < 0.01) return;
    const W = this.W, H = this.H;
    const rx = 150 * s, ry = 116 * s;
    const bx = Math.min(W - rx - 8, Math.max(rx + 8, hc[0] + 40 * s));
    const by = Math.min(H - ry - 8, Math.max(ry + 8, hc[1] - 215 * s));
    g.save(); g.globalAlpha = a; g.lineCap = "round"; g.lineJoin = "round";
    // thought trail from the head up to the bubble
    const sx = hc[0], sy = hc[1] - 50 * s, ex = bx - 30 * s, ey = by + ry - 2 * s;
    g.fillStyle = "rgba(30,41,99,0.95)"; g.strokeStyle = "rgba(199,210,254,0.9)"; g.lineWidth = 2.5;
    [[0.18, 5], [0.42, 8], [0.68, 12]].forEach(([f, r]) => { g.beginPath(); g.arc(sx + (ex - sx) * f, sy + (ey - sy) * f, r * s, 0, Math.PI * 2); g.fill(); g.stroke(); });
    // cloud outline: bumps around an ellipse, outline colour first, then fill colour
    const bumps = []; for (let i = 0; i < 12; i++) { const ang = (i / 12) * Math.PI * 2 + 0.2; bumps.push([bx + Math.cos(ang) * rx * 0.9, by + Math.sin(ang) * ry * 0.9, 20 * s]); }
    const cloud = (grow, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(bx, by, rx * 0.9 + grow, ry * 0.9 + grow, 0, 0, Math.PI * 2); g.fill(); bumps.forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r + grow, 0, Math.PI * 2); g.fill(); }); };
    cloud(3, "rgba(199,210,254,0.9)"); cloud(0, "rgb(22,30,78)");
    // dream-Jeff inside the cloud
    g.save(); g.beginPath(); g.ellipse(bx, by, rx * 0.92, ry * 0.92, 0, 0, Math.PI * 2); g.clip();
    const mini = this.getMini();
    const sw = mini.W * 0.88 * mini.dpr, sh = sw / (rx / ry), srcY = mini.H * 0.1 * mini.dpr;   // zoom in on the little Jeff
    g.drawImage(mini.canvas, mini.W * 0.06 * mini.dpr, srcY, sw, sh, bx - rx, by - ry, rx * 2, ry * 2);
    g.restore();
    // label
    const label = `💭 dreaming: ${this.dreamShown.toLowerCase()}`;
    g.font = `bold ${Math.max(11, 13 * s)}px Arial, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
    const tw = g.measureText(label).width + 16;
    g.fillStyle = "rgba(15,23,60,0.8)"; g.beginPath(); g.roundRect(bx - tw / 2, by - ry * 0.92 + 2, tw, 22, 11); g.fill();
    g.fillStyle = "#e0e7ff"; g.fillText(label, bx, by - ry * 0.92 + 13);
    g.restore();
  }

  /* ---------- drawing ---------- */
  mix(a, b, k) { return a.map((v, i) => Math.round(v + (b[i] - v) * k)); }

  limb(g, x, y, a1, L1, a2, L2) {
    const jx = x + Math.sin(a1) * L1, jy = y + Math.cos(a1) * L1;
    const ex = jx + Math.sin(a2) * L2, ey = jy + Math.cos(a2) * L2;
    g.beginPath(); g.moveTo(x, y); g.lineTo(jx, jy); g.lineTo(ex, ey); g.stroke();
    return [ex, ey];
  }

  draw(p, t) {
    const g = this.ctx, W = this.W, H = this.H, s = H / 440, R = this.reaction(t);
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.clearRect(0, 0, W, H);
    g.lineCap = "round"; g.lineJoin = "round";
    if (this.nightAmt > 0.01) this.drawNightBg(g, W, H, t, s);   // (undefined on the dream mini-pet, so skipped there)

    const rgb = this.mix([232, 244, 255], p.tcol.map((c) => c * 255), p.tint);
    const line = `rgb(${rgb})`, dim = `rgba(${rgb},0.55)`;
    const fillRGB = this.mix([94, 134, 173], p.tcol.map((c) => c * 190), p.tint * 0.6);
    const headFill = `rgb(${fillRGB})`;
    const finFill = "#2dd4bf";
    const gy = H * 0.9, cx = W * 0.5;

    // ground, shadow, files ring
    const hop = p.hop + R.hop;
    g.strokeStyle = "rgba(255,255,255,0.18)"; g.lineWidth = 2; g.beginPath(); g.moveTo(cx - 260 * s, gy); g.lineTo(cx + 260 * s, gy); g.stroke();
    g.save(); g.strokeStyle = this.extraMetricStress ? "rgba(239,68,68,0.85)" : "rgba(56,189,248,0.4)"; g.lineWidth = 3; g.setLineDash([10, 8]);
    g.lineDashOffset = -t * (this.extraMetricStress ? 90 : 14); g.beginPath(); g.ellipse(cx, gy + 4, 250 * s, 20 * s, 0, 0, Math.PI * 2); g.stroke(); g.restore();
    const sx = cx + p.x * s;
    g.fillStyle = `rgba(0,0,0,${0.3 / (1 + hop / 40)})`; g.beginPath(); g.ellipse(sx, gy + 2, (p.lie > 0.5 ? 150 : 55) * s / (1 + hop / 120), 9 * s, 0, 0, Math.PI * 2); g.fill();

    // leg geometry decides hip height so feet touch the ground
    const lenA = (a, k) => 50 * Math.cos(a) + 50 * Math.cos(a - k);
    const hipH = Math.max(lenA(p.l1, p.l1k), lenA(p.r1, p.r1k));
    const L = p.lie;
    const hipY = gy - (hipH * (1 - L) + 36 * L + hop) * s;
    const jit = () => (Math.random() - 0.5) * p.shiver * s;

    g.save();
    g.translate(sx + jit(), hipY + jit());
    g.scale(s * p.face, s);
    g.translate(L * 24, 0);
    g.rotate(-L * Math.PI / 2 + R.lean * 0);
    const lw = 7; g.lineWidth = lw;

    // sleeping props behind body: pillow
    if (L > 0.01) { g.fillStyle = "rgba(226,232,240,0.9)"; g.strokeStyle = line; g.lineWidth = 3; g.beginPath(); g.ellipse(-4, -100, 40, 20, 0, 0, Math.PI * 2); g.fill(); g.stroke(); g.lineWidth = lw; }

    const lean = p.lean + R.lean;
    const tx = Math.sin(lean) * 70, ty = -Math.cos(lean) * 70;

    // tail
    const ph = -0.25 + p.tail1, ph2 = ph + p.tail2;
    const t1 = [-Math.cos(ph) * 58, -Math.sin(ph) * 58], t2 = [t1[0] - Math.cos(ph2) * 46, t1[1] - Math.sin(ph2) * 46];
    g.strokeStyle = line; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 0); g.lineTo(t1[0], t1[1]); g.lineTo(t2[0], t2[1]); g.stroke();
    g.save(); g.translate(t2[0], t2[1]); g.rotate(Math.atan2(-Math.sin(ph2), -Math.cos(ph2)));
    g.fillStyle = finFill; g.lineWidth = 3; g.beginPath(); g.moveTo(-4, 0); g.lineTo(20, -26); g.lineTo(11, 0); g.lineTo(20, 18); g.closePath(); g.fill(); g.stroke(); g.restore();
    g.lineWidth = lw;

    // far leg & arm (dimmer, behind)
    g.strokeStyle = dim;
    this.limb(g, -4, 0, p.r1, 50, p.r1 - p.r1k, 50); const fe = [Math.sin(p.r1) * 50 + Math.sin(p.r1 - p.r1k) * 50, Math.cos(p.r1) * 50 + Math.cos(p.r1 - p.r1k) * 50];
    g.beginPath(); g.moveTo(-4 + fe[0], fe[1]); g.lineTo(-4 + fe[0] + 14, fe[1]); g.stroke();
    const sh = [tx * 0.82 - 3, ty * 0.82];
    this.limb(g, sh[0], sh[1], p.a2, 36, p.a2 + p.a2e, 34);

    // torso + dorsal fin
    g.strokeStyle = line; g.lineWidth = lw + 1;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(tx, ty); g.stroke();
    g.fillStyle = finFill; g.lineWidth = 3;
    const bx = (f) => tx * f, by = (f) => ty * f;
    g.beginPath(); g.moveTo(bx(0.35) - 3, by(0.35)); g.lineTo(bx(0.78) - 38, by(0.78) - 26 + Math.sin(t * 3) * 1.5); g.lineTo(bx(0.82) - 3, by(0.82)); g.closePath(); g.fill(); g.stroke();
    g.lineWidth = lw; g.beginPath(); g.arc(0, 0, 5, 0, Math.PI * 2); g.fillStyle = line; g.fill();

    // near leg & arm
    g.strokeStyle = line;
    this.limb(g, 3, 0, p.l1, 50, p.l1 - p.l1k, 50); const ne = [Math.sin(p.l1) * 50 + Math.sin(p.l1 - p.l1k) * 50, Math.cos(p.l1) * 50 + Math.cos(p.l1 - p.l1k) * 50];
    g.beginPath(); g.moveTo(3 + ne[0], ne[1]); g.lineTo(3 + ne[0] + 16, ne[1]); g.stroke();
    const ae = this.limb(g, tx * 0.82 + 3, ty * 0.82, p.a1, 36, p.a1 + p.a1e, 34);
    g.fillStyle = finFill; g.lineWidth = 3; g.beginPath(); g.arc(ae[0], ae[1], 6, 0, Math.PI * 2); g.fill(); g.stroke(); g.lineWidth = lw;

    // neck + head
    const nang = lean * 0.6, nx = tx + Math.sin(nang) * 14, ny = ty - Math.cos(nang) * 14;
    g.strokeStyle = line; g.beginPath(); g.moveTo(tx, ty); g.lineTo(nx, ny); g.stroke();
    g.save(); g.translate(nx, ny); g.rotate(nang + p.headPitch);
    const hm = g.getTransform(); this.drawHead(g, p, t, line, headFill, finFill, rgb); g.restore();

    // blanket
    if (p.vBlanket > 0.02) {
      g.save(); g.translate((1 - p.vBlanket) * 160, 0);
      const br = 1 + p.breath * 0.6;
      g.fillStyle = "rgba(79,91,213,0.92)"; g.strokeStyle = "#c7d2fe"; g.lineWidth = 3;
      g.beginPath(); g.moveTo(-36 * br, -62); g.quadraticCurveTo(-38 * br, -78, -20 * br, -80);
      g.lineTo(22 * br, -80); g.quadraticCurveTo(38 * br, -78, 36 * br, -62); g.lineTo(32, 118); g.lineTo(-32, 118); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = "rgba(199,210,254,0.55)"; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(-34, -40 + i * 34); g.lineTo(34, -40 + i * 34); g.stroke(); }
      g.restore();
    }
    g.restore();

    // screen-space anchors
    const hmDpr = (pt) => { const q = hm.transformPoint(new DOMPoint(pt[0], pt[1])); return [q.x / this.dpr, q.y / this.dpr]; };
    // hm was captured under the figure transform of this frame
    const hc = this.headAnchor(hm, this.dpr);
    this.effects(g, p, t, hc, s, line);
    if (this.dreamAmt > 0.01) this.drawDream(g, t, hc, s);
  }

  headAnchor(m, dpr) { const q = m.transformPoint(new DOMPoint(20, -8)); return [q.x / dpr, q.y / dpr]; }

  drawHead(g, p, t, line, headFill, finFill, rgb) {
    const jawA = Math.max(0, p.jaw) * 0.6, hx = 6, hy = 12;
    g.lineWidth = 4;

    // cap (behind face details)
    // mouth interior
    const lowTip = [hx + Math.cos(jawA) * 58 + Math.sin(jawA) * 2, hy + Math.sin(jawA) * 58 - Math.cos(jawA) * 2];
    if (jawA > 0.02) { g.fillStyle = "#6b1d2a"; g.beginPath(); g.moveTo(hx, hy); g.lineTo(68, 3); g.lineTo(lowTip[0], lowTip[1]); g.closePath(); g.fill(); }

    // tongue (inside the jaw)
    // lower jaw
    g.save(); g.translate(hx, hy); g.rotate(jawA);
    g.fillStyle = headFill; g.strokeStyle = line; g.lineWidth = 4;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(58, -3); g.quadraticCurveTo(52, 17, 24, 19); g.lineTo(-8, 15); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = "#fffdf5"; g.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) { const x = 14 + i * 11; g.beginPath(); g.moveTo(x - 3.5, -x * 0.05); g.lineTo(x, -x * 0.05 - 8); g.lineTo(x + 3.5, -x * 0.05); g.closePath(); g.fill(); g.stroke(); }
    if (p.tongue > 0.05) { g.fillStyle = "#f06a8c"; g.beginPath(); g.ellipse(32 + p.tongue * 14, 0, 10 + p.tongue * 12, 4 + p.tongue * 2, 0, 0, Math.PI * 2); g.fill(); }
    // drool
    if (p.vDrool > 0.02) {
      const len = 6 + (0.5 + 0.5 * Math.sin(t * 1.5)) * 18 * p.vDrool;
      g.strokeStyle = "rgba(125,211,252,0.9)"; g.lineWidth = 2.5; g.beginPath(); g.moveTo(44, 17); g.lineTo(44, 17 + len); g.stroke();
      g.fillStyle = "#7dd3fc"; g.beginPath(); g.arc(44, 19 + len, 3.5, 0, Math.PI * 2); g.fill();
    }
    // thermometer
    if (p.vThermo > 0.02) {
      g.save(); g.globalAlpha = Math.min(1, p.vThermo); g.rotate(-jawA);
      g.strokeStyle = "#f1f5f9"; g.lineWidth = 6; g.beginPath(); g.moveTo(22, -2); g.lineTo(84, 22); g.stroke();
      g.strokeStyle = "#ef4444"; g.lineWidth = 3.5; g.beginPath(); g.moveTo(22, -2); g.lineTo(56, 11); g.stroke(); g.restore();
    }
    // snore bubble
    if (p.vBubble > 0.02) {
      const bs = (2 + (0.5 + 0.5 * Math.sin(t * 1.6 - 1)) * 16) * p.vBubble;
      g.strokeStyle = "rgba(207,234,255,0.9)"; g.fillStyle = "rgba(207,234,255,0.25)"; g.lineWidth = 2.5; g.beginPath(); g.arc(60 + bs, -8, bs, 0, Math.PI * 2); g.fill(); g.stroke();
    }
    g.restore();

    // upper head
    g.fillStyle = headFill; g.strokeStyle = line; g.lineWidth = 4;
    g.beginPath(); g.moveTo(-22, 14); g.bezierCurveTo(-28, -14, -6, -32, 18, -29); g.bezierCurveTo(38, -27, 56, -12, 70, 3);
    g.quadraticCurveTo(40, 13, hx, hy); g.closePath(); g.fill(); g.stroke();
    // upper teeth
    g.fillStyle = "#fffdf5"; g.lineWidth = 1.5;
    for (let i = 0; i < 5; i++) { const x = 18 + i * 10, y = 12 - (x - 6) * 0.13; g.beginPath(); g.moveTo(x - 3.5, y); g.lineTo(x, y + 8); g.lineTo(x + 3.5, y); g.closePath(); g.fill(); g.stroke(); }
    // closed-mouth smile / frown line
    if (jawA < 0.15) {
      g.strokeStyle = line; g.lineWidth = 3; g.beginPath(); g.moveTo(-1, 12 - p.smile * 3); g.quadraticCurveTo(6, 12 + p.smile * 7, 14, 12 - p.smile * 3); g.stroke();
    }
    // gills + nostril
    g.strokeStyle = line; g.lineWidth = 2.5;
    for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-12 + i * 5, -6); g.lineTo(-15 + i * 5, 8); g.stroke(); }
    g.fillStyle = line; g.beginPath(); g.arc(56, -4, 2.2, 0, Math.PI * 2); g.fill();
    // blush
    if (p.blush > 0.02) { g.fillStyle = `rgba(255,111,142,${Math.min(0.7, p.blush * 0.7)})`; g.beginPath(); g.arc(20, 6, 8, 0, Math.PI * 2); g.fill(); }

    // eye
    const ex = 28, ey = -9, er = 8;
    g.fillStyle = "#fff"; g.strokeStyle = line; g.lineWidth = 2.5; g.beginPath(); g.arc(ex, ey, er, 0, Math.PI * 2); g.fill(); g.stroke();
    let blink = 0; const now = t; if (now > this.blinkAt) { this.blinkT = now; this.blinkAt = now + 2 + Math.random() * 3.5; }
    const bt = now - this.blinkT; if (bt >= 0 && bt < 0.16) blink = Math.sin((bt / 0.16) * Math.PI);
    const close = Math.min(1, Math.max(-0.3, Math.max(p.eyeClose, blink)));
    const pr = 3.6 * p.pupil;
    g.fillStyle = "#111827"; g.beginPath(); g.arc(ex + p.lookX * 3 + 1, ey + p.lookY * 3, pr, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#fff"; g.beginPath(); g.arc(ex + p.lookX * 3 + 2, ey + p.lookY * 3 - 1.5, 1.2, 0, Math.PI * 2); g.fill();
    if (close > 0.02) {
      g.save(); g.beginPath(); g.arc(ex, ey, er + 1.2, 0, Math.PI * 2); g.clip();
      g.fillStyle = headFill;
      const cover = (close * 2 * er) ; g.fillRect(ex - 12, ey - er - 2, 24, cover + 2);
      g.restore();
      g.strokeStyle = line; g.lineWidth = 2.5; g.beginPath(); g.moveTo(ex - er, ey - er + cover); g.lineTo(ex + er, ey - er + cover); g.stroke();
    }
    // brow
    g.save(); g.translate(ex, ey - 13 + p.browY * 0.6); g.rotate(-p.browTilt * 0.55);
    g.strokeStyle = line; g.lineWidth = 3.5; g.beginPath(); g.moveTo(-9, 0); g.lineTo(9, 0); g.stroke(); g.restore();
    // tired bags
    if (p.bags > 0) { }

    // night cap
    if (p.vCap > 0.02) {
      g.save(); g.translate(2, -26); g.scale(p.vCap, p.vCap);
      g.fillStyle = "#5b6bd6"; g.strokeStyle = "#e0e7ff"; g.lineWidth = 3;
      g.beginPath(); g.moveTo(-26, 4); g.quadraticCurveTo(-14, -48, -52, -62); g.quadraticCurveTo(-6, -64, 34, 2); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = "#f1f5f9"; g.beginPath(); g.arc(-52, -62, 8, 0, Math.PI * 2); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(-28, 4); g.lineTo(36, 2); g.stroke(); g.restore();
    }
  }

  effects(g, p, t, hc, s, line) {
    const [hx, hy] = hc;
    const fd = Math.sign(p.face) || 1;
    g.save(); g.lineCap = "round"; g.lineJoin = "round";

    // hearts and sparkles
    if (p.vHearts > 0.02) for (let i = 0; i < 5; i++) {
      const q = (t * 0.55 + i / 5) % 1, a = (i / 5) * 6.28 + q * 1.6;
      const x = hx + Math.sin(a) * 90 * s, y = hy - 30 * s - q * 110 * s, sz = (10 + 8 * Math.sin(Math.PI * q)) * s;
      g.globalAlpha = Math.sin(Math.PI * q) * p.vHearts;
      if (i % 2) { g.fillStyle = "#ffe066"; g.beginPath(); for (let k = 0; k < 8; k++) { const ang = k * Math.PI / 4, r = k % 2 ? sz * 0.3 : sz; g.lineTo(x + Math.sin(ang) * r, y - Math.cos(ang) * r); } g.closePath(); g.fill(); }
      else { g.fillStyle = "#ff5c8a"; g.beginPath(); g.moveTo(x, y + sz * 0.8); g.bezierCurveTo(x - sz * 1.3, y - sz * 0.2, x - sz * 0.6, y - sz, x, y - sz * 0.3); g.bezierCurveTo(x + sz * 0.6, y - sz, x + sz * 1.3, y - sz * 0.2, x, y + sz * 0.8); g.fill(); }
    }
    // zzz
    if (p.vZzz > 0.02) for (let i = 0; i < 3; i++) {
      const q = (t * 0.3 + i / 3) % 1; g.globalAlpha = Math.sin(Math.PI * q) * p.vZzz;
      g.font = `bold ${(16 + q * 22) * s}px Arial, sans-serif`; g.fillStyle = "#c7d2fe"; g.strokeStyle = "#312e81"; g.lineWidth = 3;
      const x = hx + (30 + q * 40) * s, y = hy - (30 + q * 60) * s; g.strokeText("Z", x, y); g.fillText("Z", x, y);
    }
    // steam (wavy lines)
    if (p.vSteam > 0.02) for (let i = 0; i < 4; i++) {
      const q = (t * 0.6 + i / 4) % 1, x0 = hx + (i - 1.5) * 18 * s, y0 = hy - 40 * s - q * 70 * s;
      g.globalAlpha = (1 - q) * 0.8 * p.vSteam; g.strokeStyle = "#fff"; g.lineWidth = 3 * s;
      g.beginPath(); for (let k = 0; k <= 8; k++) { const yy = y0 - k * 4 * s, xx = x0 + Math.sin(k * 0.9 + t * 4 + i) * 5 * s; k ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke();
    }
    // sweat drops
    if (p.vSweat > 0.02) for (let i = 0; i < 3; i++) {
      const q = (t * 0.9 + i / 3) % 1, side = i % 2 ? 1 : -1, x = hx + side * (36 + q * 26) * s - 14 * s * fd, y = hy - 28 * s + Math.sin(q * Math.PI) * 18 * s + q * 40 * s;
      g.globalAlpha = (1 - q * q) * p.vSweat; g.fillStyle = "#7dd3fc"; g.strokeStyle = "#e0f2fe"; g.lineWidth = 1.5;
      const r = 6 * s; g.beginPath(); g.moveTo(x, y - r * 1.8); g.bezierCurveTo(x + r * 1.5, y, x + r, y + r, x, y + r); g.bezierCurveTo(x - r, y + r, x - r * 1.5, y, x, y - r * 1.8); g.fill(); g.stroke();
    }
    // "!" (stick style: line + dot)
    if (p.vBang > 0.02) {
      const pop = Math.min(1, p.vBang * 1.4), bx = hx - 8 * s * fd, by = hy - 85 * s + Math.sin(t * 14) * 3 * s;
      g.globalAlpha = pop; g.strokeStyle = "#ff4d4d"; g.lineWidth = 8 * s; g.beginPath(); g.moveTo(bx, by - 34 * s * pop); g.lineTo(bx, by - 6 * s); g.stroke();
      g.fillStyle = "#ff4d4d"; g.beginPath(); g.arc(bx, by + 8 * s, 5 * s, 0, Math.PI * 2); g.fill();
    }
    // fish
    if (p.vFish > 0.02) {
      const fx = Math.sin(t * 1.8), x = hx + (125 + fx * 35) * s * fd, y = hy + Math.sin(t * 3) * 10 * s + 5 * s, k = s * p.vFish;
      g.globalAlpha = p.vFish; g.strokeStyle = "#fdba74"; g.fillStyle = "rgba(251,146,60,0.55)"; g.lineWidth = 3.5 * s;
      g.save(); g.translate(x, y); g.scale(fd * -1 * 1, 1);
      g.beginPath(); g.ellipse(0, 0, 26 * k / s * s, 13 * k / s * s, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      const wag = Math.sin(t * 14) * 5 * k; g.beginPath(); g.moveTo(24 * k, 0); g.lineTo(42 * k, -13 * k + wag); g.lineTo(42 * k, 13 * k + wag); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = "#111827"; g.beginPath(); g.arc(-14 * k, -3 * k, 2.6 * k, 0, Math.PI * 2); g.fill(); g.restore();
    }
    g.restore();
  }
}
