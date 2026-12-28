// The trout that live here. Each one is a single fish with a place of its own, there whether or not you notice it.
import { drawTrout } from './trout.js';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), rnd = (a, b) => a + Math.random() * (b - a), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const Shoal = {
  settle(l) { // give a lie its fish
    if (l.f) { l.f.in = l.in; return l.f; } const c = this.flow(l.x, l.z); l.seed = Math.random() * 100; l.feeds = Math.random() < .45; l.next = rnd(6, 34);
    return l.f = { in: l.in, x: l.x, z: l.z, vx: 0, vz: 0, y: 0, dp: this.bed(l.x, l.z) * .6, yaw: Math.atan2(-c[0], -c[1]), ph: rnd(0, 6), amp: .08, bd: 0, rl: 0, pt: 0, jump: 0, st: 'hold', tm: 0 };
  },
  bed(x, z) { return Math.max(.1, this.W.sample(x, z)[3]); },
  // swim toward a point. A trout in current points into it even when it's going nowhere
  fin(f, gx, gz, speed, dt, depth, rate) {
    const c = this.flow(f.x, f.z), dx = gx - f.x, dz = gz - f.z, d = Math.hypot(dx, dz) || 1, v = Math.min(speed, d * 1.9), k = Math.min(1, dt * 4); f.vx += (dx / d * v - f.vx) * k; f.vz += (dz / d * v - f.vz) * k; f.x += f.vx * dt; f.z += f.vz * dt;
    if (this.W.sample(f.x, f.z)[0] > -.5) { const g = this.grad(f.x, f.z); f.x -= g[0] * dt * 2; f.z -= g[1] * dt * 2; }
    const wx = f.vx - c[0], wz = f.vz - c[1], eff = Math.hypot(wx, wz), a = eff > .06 ? wrap(Math.atan2(wx, wz) - f.yaw) : 0, t = a * Math.min(1, dt * (2.5 + eff * 3)); f.yaw = wrap(f.yaw + t); f.bd += (clamp(t / Math.max(dt, .001) * .22, -.8, .8) - f.bd) * Math.min(1, dt * 7); f.rl += (-f.bd * .25 - wrap(f.rl)) * Math.min(1, dt * 6);
    f.ph += dt * (3.2 + eff * 6.5); f.amp += (.07 + Math.min(.2, eff * .085) - f.amp) * Math.min(1, dt * 4); const o = f.dp; f.dp += clamp(Math.min(depth, this.bed(f.x, f.z) * .82) - f.dp, -rate * dt, rate * dt); f.pt += (clamp((o - f.dp) / Math.max(dt, .001) * .55, -.6, .6) - f.pt) * Math.min(1, dt * 6); return d;
  },
  flee(l) { // off to somewhere deeper, fast
    const f = l.f; let best = null, s = -9; for (let i = 0; i < 14; i++) { const a = rnd(0, 6.28), r = rnd(3, 7.5), x = f.x + Math.sin(a) * r, z = f.z + Math.cos(a) * r, m = this.W.sample(x, z); if (m[0] > -.9) continue; const q = m[3] * 1.4 + Math.hypot(x - this.x, z - this.z) * .16; if (q > s) { s = q; best = [x, z]; } }
    [f.gx, f.gz] = best || [l.x, l.z]; f.st = 'flee'; f.tm = 0; this.r.ripple(f.x, f.z, .6);
  },
  home(l, F, x, z, sulk) { // a fish that comes off, or is let go, is still the same fish
    if (!l?.f) return; l.gone = 0; l.sulk = sulk; l.fled = 0; Object.assign(l.f, { x, z, yaw: F.yaw ?? F.hd ?? 0, dp: .18, vx: 0, vz: 0, jump: 0, y: 0, rl: 0, st: 'hold', tm: 0 }); if (!this.trout.includes(l)) this.trout.push(l);
  },
  rise(l, why) { l.f.st = 'rise'; l.f.tm = 0; l.f.why = why; },
  hop(l) { const f = l.f; f.side = Math.random() < .5 ? 1 : -1; this.launch(f); f.jv = 4 + f.in * .06; f.jump = .001; f.dp = 0; f.st = 'leap'; f.vx = Math.sin(f.yaw) * .9; f.vz = Math.cos(f.yaw) * .9; this.splash(f.x, f.z, 1); this.snd.leap(); },
  stepTrout(dt) {
    if ((this.tc = (this.tc || 0) - dt) < 0) { this.tc = .5; const D = l => { const f = l.f || l; return Math.hypot(f.x - this.x, f.z - this.z); }; for (const l of this.W.lies) if (l.gone && this.t > l.gone && l !== this.fish?.t) l.gone = 0; this.trout = this.W.lies.filter(l => !l.gone && D(l) < 30).sort((a, b) => D(a) - D(b)).slice(0, 13); this.trout.forEach(l => this.settle(l)); }
    if ((this.lt -= dt) < 0) { this.lt = rnd(120, 300); const c = this.trout.filter(l => { const a = wrap(Math.atan2(l.f.x - this.x, l.f.z - this.z) - this.r.yaw); return l.f.st === 'hold' && !(l.sulk > 0) && Math.abs(a) < .7 && Math.hypot(l.f.x - this.x, l.f.z - this.z) > 6 && this.bed(l.f.x, l.f.z) > .6; }); if (c.length && this.mode !== 'fight') { const l = c[Math.random() * c.length | 0]; l.f.st = 'charge'; l.f.tm = 0; } else this.lt = 15; }
    const T = this.t; for (const l of this.trout) {
      const f = l.f; if (!f) continue; f.tm += dt; if (l.sulk > 0) { l.sulk = Math.max(0, l.sulk - dt); if (l.sulk > 8.5 && !l.fled && f.st !== 'leap' && this.chase !== f) { l.fled = 1; this.flee(l); } } else l.fled = 0;
      if (f.st === 'chase') { if (this.chase === f) continue; f.st = 'hold'; }
      if (this.take?.f === l) { const g = this.fly(); this.fin(f, g[0], g[2], 3.2, dt, this.take.kind === 'nymph' ? this.ny.d : this.take.kind === 'dry' ? .06 : .16, 1.6); f.st = 'hold'; continue; }
      if (f.st === 'leap') { f.jump += dt; f.y = f.jv * f.jump - 4.9 * f.jump * f.jump; f.x += f.vx * dt; f.z += f.vz * dt; f.yaw += f.ys * dt; f.rl += f.rs * dt; f.ph += dt * 26; f.pt += (Math.atan2(f.jv - 9.8 * f.jump, f.fw) - f.pt) * Math.min(1, dt * 9); f.bd = Math.sin(f.jump * f.wh + f.w0) * 1.2; if (f.y > .1 && Math.random() < .4) this.drop(f.x, f.y, f.z, .4);
        if (f.y < 0) { f.jump = 0; f.y = 0; f.dp = .10; f.rl = wrap(f.rl); f.st = 'hold'; f.vx = Math.sin(f.yaw) * 1.6; f.vz = Math.cos(f.yaw) * 1.6; this.splash(f.x, f.z, 1.3); this.snd.leap(); } continue; }
      const deep = clamp(this.bed(f.x, f.z) * .60, .14, 1.05);
      if (f.st === 'charge') { this.fin(f, f.x + Math.sin(f.yaw) * 1.5, f.z + Math.cos(f.yaw) * 1.5, 1.9, dt, 0, 1.9); if (f.dp < .05) this.hop(l); continue; }   // up from the bottom at a run
      if (f.st === 'flee') { if (this.fin(f, f.gx, f.gz, f.slow ? 1.5 : 3.4, dt, deep * 1.25, .9) < .5 || f.tm > (f.slow ? 7 : 2.6)) { f.st = 'hide'; f.slow = 0; } else if (f.dp < .3 && Math.random() < dt * 7) this.r.ripple(f.x, f.z, .3); continue; }
      if (f.st === 'hide') { this.fin(f, f.gx + Math.sin(T * .4 + l.seed) * .3, f.gz, .7, dt, deep * 1.2, .3); if (!(l.sulk > 0)) f.st = 'hold'; continue; }
      if (f.st === 'rise') { // up from the bottom, tip, and down again
        const toFly = f.why !== 'feed', g = this.fly(), on = this.mode === 'water' && this.kind() === 'dry' && !this.take; if (toFly && !on) { f.st = 'hold'; continue; }
        const c = this.flow(f.x, f.z), gx = toFly ? g[0] : f.x + c[0] * .2, gz = toFly ? g[2] : f.z + c[1] * .2, d = this.fin(f, gx, gz, toFly ? 2.6 : .5, dt, f.why === 'refuse' ? .10 : -.015, Math.max(.75, deep * 1.6));
        if (f.dp > (f.why === 'refuse' ? .13 : .03) && f.tm < 1.6 || toFly && d > .55 && f.tm < 1.6) continue; f.st = 'hold'; l.next = rnd(14, 46);
        if (!toFly) { this.r.ripple(f.x, f.z, .62 + f.in * .025); this.snd.sip(Math.sin(Math.atan2(f.x - this.x, f.z - this.z) - this.r.yaw) * 8); if (Math.random() < .3) this.drop(f.x, .02, f.z, .5); }
        else if (d > 1.1) continue; else if (f.why === 'refuse') { this.r.ripple(g[0] + .1, g[2], .35); this.nopeDry(l); }
        else { this.splash(g[0], g[2], .55 + l.in * .035); this.snd.gulp(l.in / 14); this.bite(l, 1.25, 'There! Lift!'); this.jolt = 0; } continue; }
      // holding: small shifts across the current, now and then a quick slide to one side for something drifting by
      const c = this.flow(l.x, l.z), v = Math.hypot(...c), s = l.seed; let gx, gz, up = 1; if (v < .1) { const a = T * .13 * (s % 2 < 1 ? 1 : -1) + s, r = 1.4 + s % 1.8; gx = l.x + Math.sin(a) * r; gz = l.z + Math.cos(a) * r; }
      else { const w = Math.sin(T * .37 + s) * .28 + Math.sin(T * .93 + s * 2) * .10 + sm(.90, .97, Math.sin(T * .43 + s * 3)) * .55, a = Math.sin(T * .23 + s) * .22; gx = l.x + (c[1] * w + c[0] * a) / v; gz = l.z + (-c[0] * w + c[1] * a) / v; }
      if (this.mode === 'water' && this.kind() !== 'streamer' && !(l.sulk > 0)) { const g = this.fly(), d = Math.hypot(g[0] - f.x, g[2] - f.z); if (d < 1.9 && this.dragT < .6) { gx += (g[0] - gx) * .22; gz += (g[2] - gz) * .22; up = .72; } } // it has noticed
      this.fin(f, gx, gz, v < .1 ? .42 : .85, dt, deep * up, .34); if (l.feeds && !(l.sulk > 0) && this.mode !== 'fight' && (l.next -= dt) < 0) this.rise(l, 'feed');
    }
  },
  nopeDry(l) { l.sulk = 7; this.tried++; this.snd.sip(0); this.on('refuse'); this.say(this.tried > 1 ? 'Refused again. Turn over a stone in the shallows and see what they’re eating.' : 'It came up, looked, and turned away. Maybe the wrong fly.'); },
  // drawn between the river and everything that stands in it: dim, wavering, easy to miss
  drawUnder(r) {
    const S = this.sun(r), cs = Math.cos(r.yaw), sn = Math.sin(r.yaw); let seen = 0;
    for (const l of this.trout) {
      const f = l.f; if (!f || f.jump || l.gone) continue; const dx = f.x - r.ex, dz = f.z - r.ez, z = dx * sn + dz * cs, x = dx * cs - dz * sn, d = Math.hypot(dx, dz); if (z < 1 || Math.abs(x) > z * r.asp / r.f * 1.1 + 1.5 || d > 24) continue;
      const bed = this.bed(f.x, f.z), o = this.body(f), k = 1 - .45 * sm(8, 22, d), hx = Math.sin(f.yaw), hz = Math.cos(f.yaw);
      if (d < 13 && bed < 1.5) { const L = o.len * .46, y = -Math.min(bed, f.dp + .30) * .75, al = .075 * k * (1 - sm(.6, 1.5, bed)); for (const w of [1.5, 1.05, .65]) r.ribbon([-1, -.55, 0, .5, 1].map(q => [f.x + hx * L * q + .12, y, f.z + hz * L * q + .10]), i => [.01, .055, .095, .08, .02][i] * o.len * w, [.03, .035, .03], al, 0, .8, 60); }
      o.y *= .72; // water lifts what's under it toward the eye
      drawTrout(r, { ...o, lod: d > 5 ? 1 : 0, alpha: k * (this.chase === f ? 1.2 : 1), veil: this.chase === f ? 1.7 : 2.15 }, S); if (d < 8 && f.dp < .55 && Math.abs(x) < z * .5 && f.st === 'hold') seen = 1;
    }
    if (seen && this.t > 9 && !this.told1 && this.mode !== 'fight') { this.told1 = 1; this.say('Look into the water. That shadow holding in the current is a trout.', 1); }
  },
};
