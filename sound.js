// Everything you hear is made here: water, wind, birds, reel.
export class Sound {
  constructor() { this.a = null; this.muted = false; this.light = 'evening'; this.acc = 0; }
  start(ambient = true) {
    if (this.a) { this.a.resume?.(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const a = this.a = new A(); a.resume?.();
    this.out = a.createGain(); this.out.gain.value = this.muted ? 0 : .8; const c = a.createDynamicsCompressor(); this.out.connect(c); c.connect(a.destination);
    const n = this.noise = a.createBuffer(1, a.sampleRate * 4, a.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    if (!ambient) return;
    // river: low body, mid chatter, and small bubbles that come and go
    this.bed(260, .6, .20, .05, 0); this.bed(760, .8, .075, .21, -.35); this.bed(1500, 1.2, .034, .37, .4); this.bed(3400, .7, .010, .11, .1); this.wind = this.bed(480, .35, .02, .07, .2);
    this.bub = setInterval(() => { if (this.a.state === 'running' && !this.muted) for (let i = 0; i < 2; i++) this.blip(300 + Math.random() * 700, .05 + Math.random() * .06, .006 + Math.random() * .012, Math.random() * .4, 1.5, Math.random() * 2 - 1); }, 260);
    const bird = () => { this.bt = setTimeout(() => { if (this.a.state === 'running') this.bird(); bird(); }, 9000 + Math.random() * 16000); }; this.bt = setTimeout(() => { this.bird(); bird(); }, 3500);
  }
  mute(m) { this.muted = m; if (this.a) this.out.gain.setTargetAtTime(m ? 0 : .8, this.a.currentTime, .1); }
  pan(x) { const p = this.a.createStereoPanner ? this.a.createStereoPanner() : this.a.createGain(); if (p.pan) p.pan.value = Math.max(-1, Math.min(1, x)); p.connect(this.out); return p; }
  bed(f, q, g, lfo, pan) { const a = this.a, s = a.createBufferSource(); s.buffer = this.noise; s.loop = true; s.playbackRate.value = .8 + Math.random() * .4; const b = a.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; const v = a.createGain(); v.gain.value = g; const l = a.createOscillator(), lg = a.createGain(); l.frequency.value = lfo; lg.gain.value = g * .45; l.connect(lg); lg.connect(v.gain); l.start(); s.connect(b); b.connect(v); v.connect(this.pan(pan)); s.start(0, Math.random() * 3); return v; }
  burst(f0, f1, dur, g, q = 1, pan = 0, type = 'bandpass', at = 0) { if (!this.a || this.muted) return; const a = this.a, t = a.currentTime + at, s = a.createBufferSource(); s.buffer = this.noise; const b = a.createBiquadFilter(); b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur); const v = a.createGain(); v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(g, t + dur * .25); v.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(b); b.connect(v); v.connect(this.pan(pan)); s.start(t, Math.random() * 3, dur + .05); }
  blip(f, dur, g, at = 0, rise = 1.4, pan = 0) { if (!this.a || this.muted) return; const a = this.a, t = a.currentTime + at, o = a.createOscillator(), v = a.createGain(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * rise, t + dur); v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(g, t + dur * .2); v.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(v); v.connect(this.pan(pan)); o.start(t); o.stop(t + dur + .03); }
  whoosh(p) { const k = Math.min(1.4, p / 9); this.burst(500 + 500 * k, 1500 + 900 * k, .30, .10 + .16 * k, 1.6); this.burst(2500, 5200, .22, .025 * k, 2, 0, 'bandpass', .05); }
  rip(k) { this.burst(900, 2600, .35, .22 * k, .8); for (let i = 0; i < 5; i++) this.blip(600 + Math.random() * 600, .06, .04, .05 + i * .04, 1.8); }
  crack() { this.burst(5000, 1800, .05, .8, .6, 0, 'highpass'); this.burst(1400, 500, .16, .3, 1, 0, 'bandpass', .02); }
  snap() { this.burst(3800, 900, .07, .7, 1.2); this.blip(820, .18, .12, 0, .35); }
  plop(k) { this.blip(420 - 160 * k, .09, .05 + .16 * k, 0, 1.7); this.burst(1200, 600, .14, .03 + .14 * k, 1); }
  sip(x) { const p = x / 9; this.blip(340, .07, .10, 0, 2.1, p); this.blip(620, .05, .04, .06, 1.5, p); }
  gulp(k) { this.blip(210, .14, .28, 0, 2.2); this.burst(900, 320, .30, .24 + .16 * k, .8); this.blip(480, .08, .10, .08, 1.6); }
  leap() { this.burst(700, 2800, .32, .34, .6); this.burst(1800, 420, .5, .30, .7, 0, 'bandpass', .12); for (let i = 0; i < 9; i++) this.blip(500 + Math.random() * 900, .06, .035, .2 + Math.random() * .5, 1.6, Math.random() - .5); }
  run() { this.burst(600, 1400, .35, .12, .9); }
  net() { this.burst(1000, 400, .5, .25, .7); [392, 494, 587].forEach((f, i) => { this.blip(f, 1.3, .05, i * .16, 1.001); this.blip(f * 2, .9, .014, i * .16, 1.001); }); }
  click(m, out) { if (!this.a) return; this.acc += m; const st = out ? .030 : .042; let n = 0; while (this.acc > st && n < 5) { this.acc -= st; this.burst(out ? 3100 : 2300, out ? 2600 : 1800, .018, out ? .30 : .20, 5, .2, 'bandpass', n * .009); n++; } if (n === 5) this.acc = 0; }
  strip() { this.burst(1500, 2600, .13, .10, 1.4, .1); this.blip(500 + Math.random() * 200, .05, .02, .06, 1.5); }
  tick() { this.burst(1200, 700, .025, .10, 3); }
  step(depth) { if (depth > 0) { this.burst(500, 1300, .22, .10 + depth * .12, .8, Math.random() * .4 - .2); this.blip(300 + Math.random() * 200, .08, .04, .05, 1.8); } else { for (let i = 0; i < 3; i++) this.burst(2200 + Math.random() * 1800, 900, .07, .05, .9, Math.random() * .4 - .2, 'bandpass', i * .035); this.burst(160, 80, .10, .20, .8); } }
  paddle() { this.burst(420, 1000, .5, .13, .9, .3); for (let i = 0; i < 6; i++) this.blip(700 + Math.random() * 700, .05, .025, .55 + i * .09 + Math.random() * .05, 1.6, .3); }
  board() { this.burst(260, 120, .16, .45, 1.2); this.burst(700, 300, .3, .14, .8, 0, 'bandpass', .08); }
  stone() { this.burst(1800, 700, .06, .5, 2); this.burst(900, 400, .09, .4, 2, 0, 'bandpass', .10); this.burst(600, 1500, .4, .2, .8, 0, 'bandpass', .14); }
  bird() {
    if (!this.a || this.muted) return; const a = this.a, p = Math.random() * 1.6 - .8;
    const tone = (f0, f1, at, d, g) => { const t = a.currentTime + at, o = a.createOscillator(), v = a.createGain(), e = a.createDelay(), eg = a.createGain(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d * .8); v.gain.setValueAtTime(.0001, t); v.gain.linearRampToValueAtTime(g, t + d * .15); v.gain.setValueAtTime(g, t + d * .75); v.gain.linearRampToValueAtTime(.0001, t + d); e.delayTime.value = .27; eg.gain.value = .35; const q = this.pan(p); o.connect(v); v.connect(q); v.connect(e); e.connect(eg); eg.connect(q); o.start(t); o.stop(t + d + .1); };
    if (this.light !== 'noon' && Math.random() < .55) { const f = 560 + Math.random() * 60; tone(f, f * 1.42, 0, .55, .020); tone(f * 1.42, f * 1.40, .52, .9, .024); tone(f * 1.38, f * 1.02, 1.4, .6, .016); } // loon, a long way off
    else { const f = 3050 + Math.random() * 350; tone(f, f, 0, .38, .009); tone(f * 1.22, f * 1.22, .46, .34, .010); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) tone(f * 1.22, f * 1.21, .92 + i * .44 + j * .125, .11, .008); } // white-throated sparrow
  }
}
