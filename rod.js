// Turns movement into casting. The same reader serves the phone's sensors, a finger and a mouse.
const D = Math.PI / 180;
export class Strokes {
  constructor(sink) { this.s = sink; this.p = null; this.w = 0; this.yr = 0; this.st = 0; this.lat = 0; this.quiet = 0; }
  // a stroke is over when it slows, or when a hand (or mouse) stops so dead that no more movement arrives
  end() { clearTimeout(this.w8); if (!this.st) return; const tr = Math.abs(this.p - this.p0), d = this.st; this.st = 0; if (tr > .38 && this.pk > 2.8) { this.quiet = this.t + .35; this.w = 0; d > 0 ? this.s.back(this.pk) : this.s.fwd(this.pk, this.y); } }
  // p: rod angle above level, past vertical is > pi/2. y: heading. roll: wrist roll rate. t: seconds
  feed(p, y, t, roll = 0) {
    this.s.pose(p, y); if (this.p === null || t - this.t > .25) { this.p = p; this.y = y; this.t = t; this.w = this.yr = 0; this.st = 0; return; }
    const dt = t - this.t; if (dt < .004) return; const k = 1 - Math.exp(-dt / .022), w0 = this.w;
    this.w += ((p - this.p) / dt - this.w) * k; this.yr += ((y - this.y) / dt - this.yr) * k; this.p = p; this.y = y; this.t = t; const w = this.w, aw = Math.abs(w);
    // fore-and-aft: back cast, forward cast, strike
    if (!this.st && aw > 1.9) { this.st = Math.sign(w); this.p0 = p; this.pk = aw; this.t0 = t; this.sent = 0; }
    else if (this.st) {
      const v = w * this.st; if (v > this.pk) this.pk = v;
      if (this.st > 0 && !this.sent && (t - this.t0 > .05 || w < w0) && (p - this.p0 > .07)) { this.sent = 1; this.s.lift(this.pk); }
      if (v < this.pk * .35 || v < .9) this.end(); else { clearTimeout(this.w8); this.w8 = setTimeout(() => this.end(), 55); }
    }
    // sideways flick, or a roll of the wrist: mend
    // where the tip goes decides the side; a pure roll only counts when the tip barely moves
    const m = Math.abs(this.yr) > .9 ? this.yr : this.yr + roll * .30, am = Math.abs(m), yd = this.yr * dt, rd = roll * dt;
    if (t > this.quiet && !this.lat && am > 1.6 && am > aw * 1.1) { this.lat = Math.sign(m); this.mk = am; this.ya = this.ro = 0; }
    if (this.lat) { const v = m * this.lat; this.mk = Math.max(this.mk, v); this.ya += yd; this.ro += rd; if (v < this.mk * .35) { const tip = Math.abs(this.ya) > .09, side = tip ? this.ya : this.ro * .30; if (Math.abs(side) > .09) (this.g ||= []).push({ d: Math.sign(side), size: Math.abs(side), pk: this.mk }); this.lat = 0; this.lt = t; } }
    else if (this.g?.length && t - this.lt > .09) { const q = mainStroke(this.g); this.g = []; this.quiet = t + .45; this.s.mend(q.d, q.pk / 4.5); }
  }
}
// The phone as a rod: follow the direction its top edge points, so it works screen up, sideways or anything between.
export class PhoneRod {
  constructor(strokes) { this.k = strokes; this.f = null; this.live = 0; this.h = e => this.ev(e); }
  listen() { addEventListener('deviceorientation', this.h); }
  stop() { removeEventListener('deviceorientation', this.h); }
  centre() { this.f = null; }
  ev(e) {
    if (e.beta === null || e.alpha === null) return; const a = e.alpha * D, b = e.beta * D, g = e.gamma * D, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cg = Math.cos(g), sg = Math.sin(g);
    const v = [-sa * cb, ca * cb, sb], x = [ca * cg - sa * sb * sg, sa * cg + ca * sb * sg, -cb * sg], z = [ca * sg + sa * sb * cg, sa * sg - ca * sb * cg, cb * cg]; this.live++;
    const h = Math.hypot(v[0], v[1]); if (!this.f) { if (h < .3) return; this.f = [v[0] / h, v[1] / h]; this.lx = null; }
    const fw = v[0] * this.f[0] + v[1] * this.f[1], rt = v[0] * this.f[1] - v[1] * this.f[0], t = (e.timeStamp || performance.now()) / 1000;
    let roll = 0; if (this.lx && t > this.lt) roll = (z[0] * this.lx[0] + z[1] * this.lx[1] + z[2] * this.lx[2]) / Math.max(.008, t - this.lt); // turn about the rod's own axis
    this.lx = x; this.lt = t; this.k.feed(Math.atan2(v[2], fw), Math.asin(Math.max(-1, Math.min(1, rt))), t, Math.abs(roll) < 25 ? roll : 0);
  }
}
// People wind up before a flick and snap back after it. Of the strokes in one gesture, the main one is the flick:
// the first, unless a later one goes clearly farther.
const mainStroke = g => g.reduce((a, b) => b.size > a.size * 1.25 ? b : a);
// A flick of the mouse: quick, mostly sideways, then it stops. Slow or long sweeps are just someone taking aim.
export class Flick {
  constructor(cb) { this.cb = cb; this.on = 0; this.quiet = 0; this.t = null; this.g = []; }
  get busy() { return !!this.on || this.g.length > 0; }
  move(x, y, w, t) { // pixels, width of the water in pixels, seconds
    if (this.t === null || t - this.t > .12) { this.end(); this.x = x; this.y = y; this.t = t; this.v = 0; return; } const dt = t - this.t; if (dt < .003) return;
    const v = (x - this.x) / w / dt, k = 1 - Math.exp(-dt / .014); this.v += (v - this.v) * k; const s = Math.sign(this.v), a = Math.abs(this.v);
    if (!this.on && a > .5) { this.on = s; this.x0 = this.x; this.y0 = this.y; this.t0 = this.t; this.pk = a; clearTimeout(this.w9); } this.x = x; this.y = y; this.t = t;
    if (this.on) { if (s !== this.on || a < this.pk * .22) { this.end(); return; } this.pk = Math.max(this.pk, a); clearTimeout(this.w8); this.w8 = setTimeout(() => this.end(), 45); }
  }
  end(now) { // a stroke is over; wait a moment in case it was only the wind-up
    clearTimeout(this.w8); if (this.on) { this.g.push({ d: this.on, size: Math.abs(this.x - this.x0), dy: Math.abs(this.y - this.y0), T: this.t - this.t0, pk: this.pk }); this.on = 0; }
    clearTimeout(this.w9); if (!this.g.length) return; if (now) this.decide(); else this.w9 = setTimeout(() => this.decide(), 80);
  }
  decide() {
    clearTimeout(this.w9); const g = this.g; this.g = []; if (!g.length || this.t < this.quiet) return; const m = mainStroke(g), after = g.slice(g.indexOf(m) + 1);
    if (m.size < this.min || m.T > .36 || m.size < m.dy * 1.1 || m.pk < .8) return; if (m.size > this.max && !after.some(q => q.d !== m.d && q.size > m.size * .3)) return; // a long sweep only counts if it snaps back
    this.quiet = this.t + .45; this.cb(m.d, Math.max(.65, Math.min(1.5, m.pk / 1.7)));
  }
  span(w) { this.min = Math.max(26, w * .035); this.max = w * .40; return this; }
}
// One button instead of a wrist. Press: cast, or set the hook. Hold: keep false casting, or wind in a fish.
// It works the same simulation as the phone does, just with a caster whose timing is always good.
export class Hand {
  constructor(sim, onWind) { this.s = sim; this.wind = onWind; this.down = false; this.x = .5; this.y = 0; this.p = .45; this.off = 0; this.free = 0; }
  press() {
    if (this.off || this.down) return; const s = this.s; this.down = true; this.spent = false;
    if (s.mode === 'fight' || s.mode === 'air' || s.mode === 'settle') return;
    if (s.take) { this.spent = true; s.lift(7); return; }                                  // a trout has it: this is the strike
    if (s.t - (s.missT ?? -9) < 1.1) { this.spent = true; return; }                          // a strike that came a moment late shouldn't rip the line off the water
    if (s.mode === 'water' || s.mode === 'carry') { this.casting = true; s.back(8.5); }
  }
  release() { this.down = false; this.spent = false; }
  get mends() { const s = this.s; return !this.off && s.mode === 'water' && !s.take && (s.kind() === 'dry' || s.kind() === 'wet'); }
  second() { const s = this.s; if (this.off || s.mode !== 'water') return; if (s.take) { this.press(); this.release(); } else if (s.kind() === 'streamer') s.strip(.45); else s.mend(s.up(), 1); }
  update(dt, aim) {
    if (this.off) return; if (!Number.isFinite(aim)) aim = 0; const s = this.s, air = s.mode === 'air'; this.y += (Math.max(-.72, Math.min(.72, aim)) - this.y) * Math.min(1, dt * 14);
    if (air && s.dir < 0 && s.u >= 1 && s.over > .05) s.fwd(9, this.y); else if (air && s.dir > 0 && s.u >= 1 && s.over > .04 && this.down && !this.spent) s.back(8.5);
    let want = .45; if (air) want = s.dir < 0 ? 1.9 : .8; else if (s.mode === 'settle') want = .7; else if (s.mode === 'fight') want = s.fish?.jump ? .62 : .94; else if (s.mode === 'water') want = { dry: .42, wet: .36, nymph: .72, streamer: .32 }[s.kind()];
    const v = air ? 7.5 : 4, d = want - this.p; this.p += Math.sign(d) * Math.min(Math.abs(d), v * dt); s.pose(this.p, this.y);
    if (s.mode === 'fight' && this.down && !this.spent) { s.reel(.85 * dt); this.wind?.(dt); }
  }
}
// Wind the painted reel with a finger. One turn takes in about a third of a metre.
export function reel(el, img, onTurn) {
  let last = null, a = 0; const ang = e => { const r = el.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); };
  const turn = d => { a += d; img.style.transform = `rotate(${a}rad)`; onTurn(Math.abs(d) * .34 / 6.283 * 1.6); };
  el.addEventListener('pointerdown', e => { last = ang(e); try { el.setPointerCapture(e.pointerId); } catch { } e.stopPropagation(); e.preventDefault(); });
  el.addEventListener('pointermove', e => { if (last === null) return; const n = ang(e); let d = n - last; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; last = n; if (Math.abs(d) < 1.6) turn(d); e.stopPropagation(); });
  for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { last = null; }); return { turn, spin: d => { a -= d; img.style.transform = `rotate(${a}rad)`; } };
}
