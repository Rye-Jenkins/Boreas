// Four ways to fish. The fly on the leader decides which one is happening.
import { FLIES, match } from './hatch.js';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, rnd = (a, b) => a + Math.random() * (b - a), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const METHODS = {
  dry: { tab: 'Dry flies', how: 'Floats on top. Cast upstream of a rise and let it drift without drag. Lift when a trout takes it.', tied: 'Cast upstream and let it float.', base: 6.5, min: 4, max: 15 },
  wet: { tab: 'Wet flies', how: 'Swims just under the surface. Cast across and a little downstream, then let the current swing it round on a tight line. Feel for the tug.', tied: 'Cast across and down, and let it swing.', base: 8, min: 4, max: 15 },
  nymph: { tab: 'Nymphs', how: 'Euro style, along the bottom on a tight line. Lob it a short way upstream, keep the rod tip up and follow it down. When the orange sighter stops or dips, lift.', tied: 'Lob it upstream, tip up, and follow it down.', base: 3.9, min: 2.4, max: 5.6 },
  streamer: { tab: 'Streamers', how: 'A small fish in trouble. Cast across, then pull in line in short strips with a pause between. Trout chase it and hit on the pause.', tied: 'Cast across, then strip it back in short pulls.', base: 9, min: 4, max: 15 },
};
export const Methods = {
  kind() { return FLIES[this.tied].kind; },
  hint(k, t) { if (!this.hinted) this.hinted = {}; if (this.hinted[k]) return; this.hinted[k] = 1; const T = this.told || (this.told = {}); T[k] = (T[k] || 0) + 1; if (T[k] > ({ swing: 3, low: 3, still: 3, go: 3 }[k] || 99)) return; this.say(t); },   // once a cast, and it stops repeating itself
  bite(t, win, msg) { this.tried = 0; this.take = { f: t, t0: this.t, win, kind: this.kind() }; this.jolt = 1; this.on('take'); this.say(msg); },
  nope(t, msg) { t.sulk = 7; this.tried++; this.on('refuse'); this.say(this.tried > 1 ? 'Still not right. Turn over a stone in the shallows and see what they’re eating.' : msg); },
  // ---- wet fly: the current does the work, and a tight line is the point
  stepSwing(dt, g, gc) {
    const s = this.slip, v = Math.hypot(...gc) || 1, still = v < .12, good = sm(.08, still ? .16 : .28, s) * (1 - sm(1.4, 2, s)), ax = g[0] - this.x, az = g[2] - this.z, down = (ax * gc[0] + az * gc[1]) / v, side = Math.abs(ax * gc[1] - az * gc[0]) / v;
    if (still && this.drift > 2) this.hint('still', 'Little current here. Wind slowly to swim the fly.'); else if (good > .6 && this.drift > .8) this.hint('swing', 'It’s swinging. Follow it round with the rod tip.');
    if (s > 1.7) this.hint('fast', 'Swinging fast. A mend upstream slows it down.');
    if (!still && down > 3 && side < down * .28 && !this.take) { this.hang = (this.hang || 0) + dt; if (this.hang > 2.2) this.hint('hang', 'It’s hanging straight below you. Take a few steps downstream and cast again.'); }
    if (this.take || this.mending || !this.stat.casts) return;
    for (const t of this.trout) {
      if (t.sulk > 0 || t.f?.st !== 'hold') continue; const [al, ac] = this.rel(g, t); if (Math.abs(ac) > 1.6 || al < -2 || al > 1.5 || Math.random() > dt * .72 * good * (1.2 - Math.abs(ac) * .5)) continue;
      const M = match(this.tied, this.hatch, this.light); if (Math.random() > .12 + M) { this.nope(t, 'A bump, then nothing. It had a look and let go.'); break; }
      this.r.ripple(g[0], g[2], .8); this.snd.gulp(.4); this.bite(t, .75, 'Tug! Lift into it.'); break;
    }
  },
  // ---- streamer: it moves when you pull, and trout follow it
  strip(m) {
    if (this.mode === 'fight') return; if (this.kind() !== 'streamer') return this.reel(m); if (this.mode !== 'water') { if (this.mode === 'carry') this.reel(m); return; }
    if (this.take) { const f = this.take.f; this.take = null; return this.hook(f, 7); }
    this.pull = Math.min(1.3, (this.pull || 0) + m); this.pa = (this.pa || 0) + m; const gap = this.t - (this.lp ?? -9);
    if (this.pa > .2 && gap > .24) { this.pa = 0; this.lp = this.t; this.snd.strip(); this.on('strip'); const c = this.chase; if (c) { const last = c.gap || gap, lively = gap > .38 && gap < 2.3; c.heat += lively ? (Math.abs(gap - last) > .25 ? .26 : .13) * (.35 + c.M * .8) : -.05; c.gap = gap; if (!lively) this.hint('quick', 'Too steady. Pull, stop, pull. The pause is what does it.'); } else this.tempt(); }
  },
  tempt() {
    const g = this.fly(), M = match(this.tied, this.hatch, this.light), L = this.trout.filter(t => !(t.sulk > 0) && t.f?.st === 'hold' && t.shown !== this.stat.casts && Math.hypot(t.f.x - g[0], t.f.z - g[2]) < 4.2).sort((a, b) => b.in - a.in); if (!L.length || !this.stat.casts) return;
    const t = L[0]; t.shown = this.stat.casts; if (Math.random() < (.10 + .45 * M) * (.55 + .8 * sm(7, 13, t.in))) { this.chase = Object.assign(t.f, { t, st: 'chase', heat: .12, M, gap: 0 }); this.r.ripple(t.f.x, t.f.z, .4); this.hint('chase', 'Something’s following! Keep stripping, then pause.'); this.on('chase'); }
  },
  stepStrip(dt, g) {
    const q = Math.min(this.pull || 0, 3.4 * dt), c = this.chase, near = Math.hypot(g[0] - this.x, g[2] - this.z), since = this.t - (this.lp ?? this.t); this.pull = (this.pull || 0) - q; if (q) { this.L = Math.max(2.3, this.L - q); if (Math.random() < dt * 14) this.r.ripple(g[0], g[2], .2); }
    if (!this.lp && this.drift > 1.6) this.hint('go', 'Strip it: short pulls, with a pause between.');
    if (this.take) return; if (near < 3.4 || this.L < 2.6) { if (c) { c.t.sulk = 9; this.chase = null; c.st = 'hold'; this.say('It followed right to your feet and turned away. Cast again.'); } else this.hint('in', 'That one’s in. Lift and cast again.'); return; }
    if (!c) return; const ox = g[0] - this.x, oz = g[2] - this.z, ol = Math.hypot(ox, oz) || 1, tx = g[0] + ox / ol * mix(1.1, .35, clamp(c.heat, 0, 1)), tz = g[2] + oz / ol * mix(1.1, .35, clamp(c.heat, 0, 1)), dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz) || 1, sp = Math.min(2.9, d * 2.6);
    c.vx += (dx / d * sp - c.vx) * Math.min(1, dt * 5); c.vz += (dz / d * sp - c.vz) * Math.min(1, dt * 5); c.x += c.vx * dt; c.z += c.vz * dt; { const v = Math.hypot(c.vx, c.vz), w = v > .25 ? Math.atan2(c.vx, c.vz) : Math.atan2(g[0] - c.x, g[2] - c.z), a = wrap(w - c.yaw), k = a * Math.min(1, dt * 6); c.yaw += k; c.bd += (k / Math.max(dt, .001) * .2 - c.bd) * Math.min(1, dt * 8); c.ph += dt * (5 + v * 7); c.amp = .10 + Math.min(.2, v * .07); c.rl = -c.bd * .5; c.dp += (.16 - .10 * clamp(c.heat, 0, 1) - c.dp) * Math.min(1, dt * 2); } if (Math.random() < dt * 3.5) this.r.ripple(c.x, c.z, .35); c.heat -= dt * .075;
    if (since > 2.8 || c.heat <= 0) { c.t.sulk = 5; this.chase = null; this.say(since > 2.8 ? 'It lost interest. Keep the fly alive.' : 'It turned off. Change the rhythm, or the fly.'); return; }
    if (c.heat > .52 && d < .9 && since > .12 && since < 1.1 && Math.random() < dt * 1.5 * (.25 + c.M)) { this.chase = null; this.splash(g[0], g[2], .9); this.snd.gulp(1); this.bite(c.t, 1.2, 'It hit! Strip or lift!'); }
  },
  // ---- nymph: tip up, tight line, on the bottom, eyes on the sighter
  dropNymph(x, z) { const T = this.tip(), m = this.W.sample(x, z), H = Math.hypot(x - T[0], z - T[2]); this.ny = { x, z, d: 0, L: Math.hypot(H, T[1]) + Math.min(m[3], 1.3) * .85 + .2, tick: 1, tw: 0, c: 1, idle: 0 }; },
  stepNymph(dt) {
    const q = this.ny, T = this.tip(), m = this.W.sample(q.x, q.z), c = this.flow(q.x, q.z), bed = Math.max(.12, m[3] - .04), stop = this.take ? .06 : 1; this.drift += dt;
    q.x += c[0] * .86 * stop * dt; q.z += c[1] * .86 * stop * dt; q.d = Math.min(bed, q.d + .62 * dt);
    let dx = q.x - T[0], dz = q.z - T[2], H = Math.hypot(dx, dz) || .01, need = Math.hypot(H, T[1] + q.d), slack = q.L - need;
    if (this.p > .28 && slack > .1) { const k = Math.min(slack - .1, 1.3 * dt); q.L -= k; slack -= k; }           // a raised rod gathers the slack for you
    if (slack < 0) { const k = -slack; q.d = Math.max(.05, q.d - k * .5); q.x -= dx / H * k * 1.05; q.z -= dz / H * k * 1.05; q.pull = (q.pull || 0) + dt; } else q.pull = 0;
    const off = wrap(Math.atan2(q.x - this.x, q.z - this.z) - (this.H + this.y)), con = clamp(1.25 - slack / .8, 0, 1) * (1 - clamp((Math.abs(off) - .45) / .6, 0, .85)) * (this.p > .22 ? 1 : .3); q.c += (con - q.c) * Math.min(1, dt * 5); q.off = off;
    const v = Math.hypot(...c) || 1, past = ((q.x - this.x) * c[0] + (q.z - this.z) * c[1]) / v, low = q.d > bed - .16; q.tw *= Math.exp(-dt * (this.take ? 1.2 : 7));
    if (low && !this.take && v > .1 && (q.tick -= dt) < 0) { q.tick = rnd(.5, 1.7); q.tw = .30; this.on('tick'); this.snd.tick(); }
    if (this.p < .22 && this.drift > .8) this.hint('tip', 'Rod tip up. Hold the line off the water.'); else if (Math.abs(off) > .6 && this.drift > .6) this.hint('follow', `Follow the fly: turn the rod ${off > 0 ? 'right' : 'left'} with it.`); else if (low && q.c > .6) this.hint('low', 'On the bottom and tight. Watch the sighter.');
    if ((past > 3.6 || q.pull > 1.4 || this.drift > 14) && !this.take) this.hint('done', 'The drift is done. Lob it back upstream.');
    if (!this.take && this.stat.casts && q.d > bed * .5) for (const t of this.trout) {
      if (t.sulk > 0 || t.f?.st !== 'hold' || Math.hypot(t.f.x - q.x, t.f.z - q.z) > 1.25) continue; if (Math.random() > dt * 1.4) continue; const M = match(this.tied, this.hatch, this.light);
      if (Math.random() > .10 + M) { t.sulk = 5; if (++this.tried > 1) { this.tried = 0; this.say('Good drifts, no takers. Turn over a stone and check your fly.'); } break; }
      if (Math.random() > .15 + q.c) { t.sulk = 6; this.say('A trout had it and you never felt it. Tip up, line tight, follow the fly.'); break; }
      q.tw = 1; this.snd.sip(0); this.bite(t, 1.1, 'The sighter stopped. Lift!'); break;
    }
    // draw it as leader to the surface, then a fainter line down to the fly
    dx = q.x - T[0]; dz = q.z - T[2]; const N = this.n.length, u = T[1] / (T[1] + q.d), K = N - 9, sag = clamp(slack, 0, 1.2) * .45; q.K = K; const jx = q.tw * .10 * Math.sin(this.t * 34), jy = q.tw * (this.take ? .22 : .10);
    for (let i = 0; i < N; i++) { const s = i < K ? i / (K - 1) * u : mix(u, 1, (i - K + 1) / (N - K)), h = i < K ? Math.sin(Math.PI * i / (K - 1)) : 0; this.n[i] = [T[0] + dx * s + jx * h, i < K ? Math.max(0, mix(T[1], -q.d, s) - (sag + jy) * h) : mix(T[1], -q.d, s), T[2] + dz * s]; }
  },
};
