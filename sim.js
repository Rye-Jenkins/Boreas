// The fishing, the walking and the canoe. Units are metres and seconds.
import { BANK, REACHES, LEN } from './world.js';
import { drawTrout, spine } from './trout.js';
import { Shoal } from './shoal.js';
import { METHODS, Methods } from './methods.js';
import { FLIES, INSECTS, hatch, match, under } from './hatch.js';
const N = 40, ROD = 2.7, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t), rnd = (a, b) => a + Math.random() * (b - a);
const PAPER = [.965, .941, .886], SC = { dace: [1.5, 1.3, 1.05], finn: [2.2, 1.5, .35], bugger: [.95, 1.05, .75] }, FC = { ptail: [.48, .28, .16], stone: [.78, .56, .22], caddis: [.50, .68, .24], belle: [.88, .34, .22], partridge: [.86, .46, .16], leadwing: [.28, .36, .30], dace: [.30, .24, .20], finn: [.90, .60, .14], bugger: [.18, .20, .14], olive: [.50, .54, .28], drake: [.38, .24, .20], october: [.88, .46, .14], midge: [.16, .16, .14], wulff: [.80, .44, .26] };
const W_ok = m => m[0] < -1 && m[3] > .2;

export class Sim {
  constructor(river, world, say, sound) {
    this.r = river; this.W = world; this.say = say; this.snd = sound; this.on = () => { };
    this.p = .42; this.y = 0; this.tp = .42; this.ty = 0; this.bend = [0, 0, 0]; this.bv = [0, 0, 0];
    this.v = Array.from({ length: N }, () => [0, 0]); this.L = 7; this.t = 0; this.mode = 'carry'; this.casts = 0; this.drops = []; this.leaves = []; this.duns = []; this.free = 0; this.dragT = 0; this.drift = 0; this.reelV = 0; this.fish = null; this.stat = { casts: 0, mends: 0, walked: 0 };
    this.ring = true; this.hand = 1; this.lt = rnd(70, 160); this.jolt = 0; this.cls = {}; this.tied = 'wulff'; this.light = 'evening'; this.mf = 0; this.mt = 0; this.vel = 0; this.bob = 0; this.look = 0; this.tried = 0;
    const [x, z] = world.place(46, 1, -1.2); this.x = x; this.z = z; this.H = world.C[46][2] - .62; this.eye = 1.5; const [bx, bz] = world.place(38, 1, -1.0); this.boat = { x: bx, z: bz, h: world.C[38][2], vx: 0, vz: 0, aboard: false, anchor: true };
    world.lies.forEach(l => { l.in = 6.5 + l.q * (Math.random() ** 1.5) * 6.2 + (l.q > 1.2 ? 1.5 : 0); l.next = rnd(1, 9); l.sulk = 0; l.gone = 0; });
    this.n = Array.from({ length: N }, () => this.tip()); this.here(0); this.trout = [];
    for (let i = 0; i < 14; i++) { this.leaves.push([x, z, rnd(0, 6), Math.random(), 1]); this.duns.push([x, 0, z, rnd(0, 6), 1]); }
  }
  // ---------- where you are
  close(r) { return this.W.lies.filter(l => !l.gone && Math.hypot(l.x - this.x, l.z - this.z) < r); }
  here(dt) {
    const W = this.W, m = W.sample(this.x, this.z), s = this.s = W.s(this.x, this.z), i = W.reach(s); if (i !== this.ri) { this.ri = i; this.hatch = hatch(REACHES[i], this.light); if (this.t > 0) this.on('reach', REACHES[i][0]); }
    this.depth = m[0] < 0 && !this.boat.aboard ? m[3] : 0; const e = this.boat.aboard ? .98 : m[0] > -.15 ? BANK + 1.6 : Math.max(.78, 1.62 - m[3]); this.eye += (e - this.eye) * Math.min(1, dt * 5); return m;
  }
  setLight(l) { this.light = l; this.hatch = hatch(REACHES[this.ri], l); }
  go(f, t) { this.mf = clamp(f || 0, -1, 1); this.mt = clamp(t || 0, -1, 1); }
  move(dt) {
    const W = this.W, B = this.boat; this.H += this.mt * 1.35 * dt;
    if (B.aboard) { // the river does most of the work; you steer by leaning on it
      const m = W.sample(B.x, B.z), sp = Math.hypot(m[1], m[2]), i = clamp(Math.round(W.s(B.x, B.z)), 0, LEN), cx = W.C[Math.min(LEN, i + 6)]; let hx = cx[0] - B.x, hz = cx[1] - B.z; const hl = Math.hypot(hx, hz) || 1, dh = W.C[i][2]; hx = Math.sin(dh); hz = Math.cos(dh);
      let tx = m[1], tz = m[2]; if (sp < .5 && i < LEN - 60) { const k = .5 - sp; tx += hx * k; tz += hz * k; } const pond = i > LEN - 120, f = this.mf;
      if (f) { const a = pond ? this.H : dh; tx += Math.sin(a) * f * 1.15; tz += Math.cos(a) * f * 1.15; if ((this.pad = (this.pad || 0) + dt) > 1.25) { this.pad = 0; this.snd.paddle(); this.r.ripple(B.x + Math.sin(this.H + 1.3) * .8, B.z + Math.cos(this.H + 1.3) * .8, .6); } }
      const g = this.grad(B.x, B.z), near = clamp((m[0] + 3.2) / 2.2, 0, 1.4); tx -= g[0] * near * .9; tz -= g[1] * near * .9;
      for (const r of W.rocks) { const dx = B.x - r[0], dz = B.z - r[1], l = Math.hypot(dx, dz), k = r[2] + 2.4 - l; if (k > 0) { const s = Math.sign(dx * hz - dz * hx) || 1; tx += (hz * s * .9 + dx / l * .4) * Math.min(1, k); tz += (-hx * s * .9 + dz / l * .4) * Math.min(1, k); } }
      if (B.anchor) { tx = tz = 0; } const k = Math.min(1, dt * (B.anchor ? 2.4 : 1.1)); B.vx += (tx - B.vx) * k; B.vz += (tz - B.vz) * k; const nx = B.x + B.vx * dt, nz = B.z + B.vz * dt; if (W.sample(nx, nz)[0] < -.5) { B.x = nx; B.z = nz; } else { B.vx = B.vz = 0; }
      let d = (pond && f ? this.H : dh) - B.h; d = Math.atan2(Math.sin(d), Math.cos(d)); const t = clamp(d, -.35, .35) * dt * (B.anchor ? 0 : 1); B.h += t; this.H += t; this.x = B.x; this.z = B.z; this.vel = Math.hypot(B.vx, B.vz); this.bob += dt * 1.3; return;
    }
    const m = W.sample(this.x, this.z), wade = m[0] < 0 ? clamp(1.15 - m[3] * .75, .35, 1) * .95 : 1.9, want = this.mf * wade * (this.mf < 0 ? .6 : 1) * (this.mode === 'fight' ? .6 : 1); this.vel += (want - this.vel) * Math.min(1, dt * 7); if (Math.abs(this.vel) < .02) return;
    const ok = (x, z) => { const q = W.sample(x, z); if (q[0] > 13 || z < W.C[4][1] || (q[0] < 0 && q[3] > 1.02 && q[3] > m[3])) return q[0] < 0 && q[3] > 1.02 ? 'deep' : 'no'; for (const t of W.trunks) if (Math.abs(t[0] - x) < .45 && Math.hypot(t[0] - x, t[1] - z) < .45) return 'no'; for (const r of W.rocks) if (Math.hypot(r[0] - x, r[1] - z) < r[2] * .85 + .25) return 'no'; return ''; };
    const dx = Math.sin(this.H) * this.vel * dt, dz = Math.cos(this.H) * this.vel * dt, a = ok(this.x + dx, this.z + dz); if (!a) { this.x += dx; this.z += dz; } else if (!ok(this.x + dx * 1.2, this.z)) this.x += dx; else if (!ok(this.x, this.z + dz * 1.2)) this.z += dz; else { this.vel = 0; if (a === 'deep' && !this.dw) { this.dw = 1; this.say('Too deep to wade. Cross at a riffle, or take the canoe.'); setTimeout(() => { this.dw = 0; }, 9000); } }
    const step = Math.abs(this.vel) * dt; this.stat.walked += step; this.bob += step * 4.4; this.stepA = (this.stepA || 0) + step; if (this.stepA > .72) { this.stepA = 0; this.snd.step(m[0] < 0 ? clamp(m[3], .1, 1) : 0); if (m[0] < 0) { this.r.ripple(this.x + Math.sin(this.H) * .5, this.z + Math.cos(this.H) * .5, .55); } }
    if (this.mode === 'water' && (this.moved = (this.moved || 0) + step) > .55) { this.mode = 'carry'; this.moved = 0; this.take = null; this.chase = null; }
    if (Math.abs(this.vel) > .75) for (const l of this.trout) if (!l.sulk && l.f && Math.hypot(l.f.x - this.x, l.f.z - this.z) < (m[0] < 0 ? 5 : 3.4)) { l.sulk = 16; if (!this.sw) { this.sw = 1; this.say('You spooked one. Go slower near good water.'); } }
  }
  grad(x, z) { const W = this.W, a = W.sample(x + 1, z)[0] - W.sample(x - 1, z)[0], b = W.sample(x, z + 1)[0] - W.sample(x, z - 1)[0], l = Math.hypot(a, b) || 1; return [a / l, b / l]; } // toward land
  // what's within reach: turn a stone, board, step ashore, drop the anchor
  can() {
    if (this.mode === 'fight' || this.mode === 'landed') return []; const B = this.boat; if (B.aboard) return ['ashore', B.anchor ? 'weigh' : 'anchor'];
    const out = []; let b = null, d = 2.3; for (const s of this.W.stones) { if (s.done && this.t - s.done < 90) continue; const q = Math.hypot(s.x - this.x, s.z - this.z); if (q < d) { d = q; b = s; } } this.near1 = b; if (b) out.push('stone'); if (Math.hypot(B.x - this.x, B.z - this.z) < 4.6) out.push('board'); return out;
  }
  act(k) {
    const B = this.boat, W = this.W; if (!this.can().includes(k)) return null;
    if (k === 'stone') { const s = this.near1; s.done = this.t; this.snd.stone(); this.r.ripple(s.x, s.z, .7); return under(this.hatch, 3 + (Math.random() * 3 | 0)); }
    if (k === 'board') { B.aboard = true; B.anchor = false; this.x = B.x; this.z = B.z; this.H = B.h; this.mode = this.mode === 'water' ? 'carry' : this.mode; this.snd.board(); this.say('You’re in the canoe. The current will carry you. Drop the anchor stone to fish a spot.'); }
    if (k === 'anchor' || k === 'weigh') { B.anchor = k === 'anchor'; this.snd.board(); this.say(B.anchor ? 'The stone holds. Fish it as long as you like.' : 'Drifting again.'); }
    if (k === 'ashore') { let best = null; for (let r = 1; r < 9 && !best; r += .7) for (let a = 0; a < 6.28; a += .35) { const x = B.x + Math.sin(a) * r, z = B.z + Math.cos(a) * r, m = W.sample(x, z); if (m[0] < 2 && (m[0] > 0 || m[3] < .7) && !W.rocks.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] + .3)) { best = [x, z]; break; } } if (!best) { this.say('Too deep to step out here. Paddle nearer the bank.'); return null; } B.aboard = false; B.anchor = true; B.vx = B.vz = 0; [this.x, this.z] = best; if (this.mode === 'water') this.mode = 'carry'; this.vel = 0; this.snd.step(.4); this.say('You step ashore and pull the canoe in.'); }
    return true;
  }
  bringBoat() { const g = this.grad(this.x, this.z), B = this.boat; if (B.aboard) return; for (let r = 1.5; r < 16; r += .5) { const x = this.x - g[0] * r, z = this.z - g[1] * r; if (W_ok(this.W.sample(x, z))) { B.x = x; B.z = z; B.h = this.W.C[clamp(Math.round(this.s), 0, LEN)][2]; B.anchor = true; this.say('The canoe is beside you.'); return; } } }
  tie(k) { this.cls[this.kind()] = this.cl; this.tied = k; this.cl = this.cls[this.kind()] || METHODS[this.kind()].base; this.tried = 0; this.chase = null; if (this.mode === 'water') this.mode = 'carry'; this.say(`${FLIES[k].name}. ${METHODS[this.kind()].tied}`); }
  get rig() { return METHODS[this.kind()]; }
  // ---------- rod geometry
  // the eye tilts with the rod, so a raised rod stays in the picture until it goes over your shoulder
  seen() { const p = this.p, k = clamp((p - 1.05) / .85, 0, 1); return p < 0 ? p : p * (.6 + .4 * k * k * (3 - 2 * k)); }
  tipDir() { const a = this.seen(), y = this.H + this.y; return [Math.sin(y) * Math.cos(a), Math.sin(a), Math.cos(y) * Math.cos(a)]; }
  butt() { const c = Math.cos(this.r.yaw), s = Math.sin(this.r.yaw), x = .30 * this.hand, z = .55; return [this.r.ex + x * c + z * s, this.r.ey - .37, this.r.ez + z * c - x * s]; }
  rodPts(k = 18) { const b = this.butt(), d = this.tipDir(), P = []; for (let i = 0; i <= k; i++) { const s = i / k, f = s ** 2.3; P.push([b[0] + d[0] * ROD * s + this.bend[0] * f, b[1] + d[1] * ROD * s + this.bend[1] * f, b[2] + d[2] * ROD * s + this.bend[2] * f]); } return P; }
  tip() { const b = this.butt(), d = this.tipDir(); return [0, 1, 2].map(i => b[i] + d[i] * ROD + this.bend[i]); }
  fly() { return this.n[N - 1]; }
  // ---------- hands
  pose(p, y) { this.tp = clamp(p, -.35, 2.75); this.ty = clamp(y, -.75, .75); }
  lift(w) { // first instant of a raised rod: either you just struck a fish, or you didn't
    if (this.mode === 'fight') return;
    if (this.take) { const dt = this.t - this.take.t0; const f = this.take; this.take = null;
      if (dt < .06 && f.kind === 'dry') { f.f.sulk = 9; this.say('Too quick. Let the trout turn down with the fly, then lift.'); this.missT = this.t, this.on('miss'); }
      else this.hook(f.f, w); }
    else if (!this.auto && this.mode === 'water' && this.kind() === 'streamer') this.strip(.22);
  }
  back(power) {
    if (this.mode === 'fight' || this.mode === 'landed') return;
    if (this.mode === 'water' || this.mode === 'carry') {
      if (this.t < (this.hookLock || 0)) return; this.L = clamp(this.cl || this.rig.base, this.rig.min, this.rig.max); this.chase = null; this.hinted = {}; this.take = null; if (this.mode === 'carry') { const T = this.tip(); this.n = Array.from({ length: N }, (_, i) => { const q = i / N; return [T[0], T[1] - q * Math.min(1.6, T[1] - .1), T[2]]; }); }
      this.mode0 = this.mode; this.casts = 0; this.old = this.n.map(p => p.slice()); this.blend = 0; this.air(-1); this.score = .75; this.snd.rip(clamp(power / 10, .3, 1)); const f = this.fly();
      if (this.mode0 !== 'carry') { for (let i = 0; i < 14; i++) this.drop(mix(f[0], this.x, Math.random() * .5), 0, mix(f[2], this.z, Math.random() * .5), 1.2); this.r.ripple(f[0], f[2], .6); } if (!this.auto) this.say('Wait for it. Let the line straighten out behind you.', 1); return;
    }
    if (this.mode === 'air' && this.dir > 0) { const s = this.timing(); this.score = mix(this.score, s, .6); this.air(-1); this.snd.whoosh(power); }
  }
  fwd(power, yaw) {
    if (this.mode !== 'air' || this.dir > 0) return;
    const s = this.timing(); this.score = mix(this.score, s, .7); this.casts++;
    const more = this.casts > 1 && s > .5, top = this.rig.max, nym = this.kind() === 'nymph', full = this.L >= top - .05; if (more) this.L = Math.min(top, this.L + 1.9 * clamp(power / 9, .8, 1.2)); this.cl = this.L;
    if (this.u < .55) { this.snd.crack(); this.say('That snapped. Give the back cast longer to unroll.'); this.score *= .45; }
    else if (this.over > .7) { this.say('The line fell behind you. Come forward a touch sooner.'); this.score *= .7; }
    this.aim = clamp(yaw, -.7, .7) + this.H; this.air(1); this.snd.whoosh(power * 1.15); if (s > .5) this.say(more && full ? `${this.feet()} feet. ${nym ? 'That’s as far as a tight line reaches.' : 'That’s all the line this rod will carry.'}` : this.casts === 1 ? nym ? `${this.feet()} feet. Let it drop in.` : `${this.feet()} feet. Let it fall, or false cast to reach farther.` : `${this.feet()} feet.`, 1);
  }
  // where the fly comes down if this cast is let go: the same sum the landing uses, so the mark on the water is honest
  mark() { const y = this.dir > 0 ? this.aim : this.H + clamp(this.y, -.7, .7), d = 2.7 + this.L * mix(.5, .97, clamp(this.score, .1, 1)); return [this.x + Math.sin(y) * d, this.z + Math.cos(y) * d]; }
  feet() { const g = this.mark(); return Math.round(Math.hypot(g[0] - this.x, g[1] - this.z) * 3.28); }
  timing() { const u = this.u; if (u < 1) return clamp((u - .35) / .6, .05, 1) ** 1.3; return clamp(1.12 - this.over * .9, .15, 1); }
  air(dir) { this.mode = 'air'; this.dir = dir; this.u = 0; this.over = 0; this.T = .24 + this.L * .034; this.loop = mix(1.7, .55, this.score || .7); this.take = null; }
  up() { const c = this.flow(this.n[N >> 1][0], this.n[N >> 1][2]); return Math.cos(this.H) * c[0] - Math.sin(this.H) * c[1] > 0 ? -1 : 1; } // which hand is upstream
  mend(dir, power) {
    if (this.mode !== 'water' || this.mending || this.kind() === 'nymph') return; const u = this.up();
    this.mending = { t: 0, d: dir, a: clamp(power, .6, 1.5) * 1.9 }; this.L = Math.min(17, this.L + .55); this.stat.mends++; this.snd.whoosh(3);
    if (dir === u) this.say(this.dragT > .2 ? 'Good mend. The fly is drifting free again.' : 'Nice. That belly upstream buys you time.', 1); else this.say(`That mend went downstream. Flick against the current, to the ${u < 0 ? 'left' : 'right'}.`);
  }
  reel(m) { // metres of line taken in
    this.reelA = (this.reelA || 0) + m; if (this.mode === 'water') { if (this.kind() === 'streamer') return this.strip(m); const lo = this.rig.min; if (this.kind() === 'nymph') { this.ny.L = Math.max(2, this.ny.L - m * .9); this.cl = Math.max(lo, (this.cl || this.rig.base) - m * .5); } else { this.L = Math.max(lo, this.L - m * .9); this.cl = Math.max(lo, Math.min(this.cl || this.rig.base, this.L)); } } else if (this.mode === 'carry') this.cl = Math.max(this.rig.min, (this.cl || this.rig.base) - m * .9); if (m > .002) this.snd.click(m, 0);
  }
  drop(x, y, z, k = 1) { this.drops.push([x, y, z, rnd(-.8, .8) * k, rnd(1, 2.6) * k, rnd(-.7, .7) * k, rnd(.006, .02), 0]); }
  splash(x, z, k) { this.r.ripple(x, z, clamp(k, .4, 1.3)); if (k > .8) this.r.ripple(x + .15, z, .7); for (let i = 0; i < 16 * k; i++) this.drop(x + rnd(-.1, .1), .03, z + rnd(-.1, .1), k); }
  // ---------- line on the water
  layLine(yaw, reach, q) {
    const T = this.tip(), wig = mix(.75, .22, q), ph = rnd(0, 6), out = [];
    for (let i = 0; i < N; i++) { const s = i / (N - 1), d = s * reach, w = Math.sin(s * 11 + ph) * wig * s * (1.1 - s * .5) + (1 - q) * Math.sin(s * 5 + ph) * .5 * s; out.push([T[0] + Math.sin(yaw) * d + Math.cos(yaw) * w, 0, T[2] + Math.cos(yaw) * d - Math.sin(yaw) * w * .4]); }
    this.n = out; this.v.forEach(v => { v[0] = v[1] = 0; });
  }
  airShape() { // rod leg out to the loop, fly leg trailing back over the top
    const T = this.tip(), y = this.dir > 0 ? this.aim : this.H, up = this.dir > 0 ? .02 : .16, D = [Math.sin(y) * this.dir, up, Math.cos(y) * this.dir];
    const u = this.u, L = this.L, a = u * L, h = this.loop * (1 - .55 * u), c = Math.PI * h / 2, sag = this.over, out = [];
    for (let i = 0; i < N; i++) {
      const s = i / (N - 1) * L; let f, v = 0;
      if (s <= a) { f = s; v = 0; } else if (s < a + c) { const t = (s - a) / h * 2; f = a + Math.sin(t) * h / 2; v = (1 - Math.cos(t)) * h / 2; } else { f = a - (s - a - c); v = h; }
      const g = s / L, fall = sag * sag * 2.6 * g * (1.3 - g * .3) + g * g * .35 * (1 - Math.abs(u * 2 - 1)) + Math.sin(g * 7 + this.t * 6) * .03;
      const back = f < 0 ? -f * .13 : 0;
      out.push([T[0] + D[0] * f, Math.max(.02, T[1] + D[1] * Math.max(f, 0) + back + v - fall), T[2] + D[2] * f]);
    }
    return out;
  }
  step(dt) {
    this.t += dt; this.move(dt); this.here(dt);
    { const r = this.r, foot = !this.boat.aboard, sw = foot ? Math.sin(this.bob) * .012 * clamp(Math.abs(this.vel), 0, 1.4) : Math.sin(this.bob) * .010; r.ex = this.x; r.ez = this.z; r.ey = this.eye + (foot ? Math.abs(Math.sin(this.bob)) * .035 * clamp(Math.abs(this.vel), 0, 1.4) : sw); const F = this.fish; let l = this.y * .32; if (F) { l = Math.atan2(F.x - this.x, F.z - this.z) - this.H; l = clamp(Math.atan2(Math.sin(l), Math.cos(l)) * .7, -.8, .8); } this.look += (l - this.look) * Math.min(1, dt * 1.6); r.yaw = this.H + this.look; r.roll = sw; }
    const k = 1 - Math.exp(-dt * 26), p0 = this.p;
    this.p += (this.tp - this.p) * k; this.y += (this.ty - this.y) * k; const w = (this.p - p0) / Math.max(dt, .001);
    // rod flex: lags the hand, loads against line and fish
    const d = this.tipDir(), q = [0, 0, 0], hyp = Math.cos(this.p), yy = this.H + this.y; const tang = [-Math.sin(yy) * Math.sin(this.p), hyp, -Math.cos(yy) * Math.sin(this.p)];
    const load = this.mode === 'air' ? .055 : .028; for (let i = 0; i < 3; i++) q[i] = -tang[i] * w * load;
    if (this.mode === 'fight') { const F = this.fish, T = this.tip(), v = [F.x - T[0], -T[1], F.z - T[2]], l = Math.hypot(...v) || 1, m = clamp(F.T, 0, 1.25) * (.55 + .7 * clamp(Math.sin(this.p), .1, 1)); for (let i = 0; i < 3; i++) q[i] += v[i] / l * m * 1.9; }
    if (this.jolt > .02) { const T = this.tip(), f = this.fly(), v = [f[0] - T[0], f[1] - T[1], f[2] - T[2]], l = Math.hypot(...v) || 1; for (let i = 0; i < 3; i++) q[i] += v[i] / l * this.jolt * .55; this.jolt *= Math.exp(-dt * 3.2); }
    for (let i = 0; i < 3; i++) { this.bv[i] += ((q[i] - this.bend[i]) * 420 - this.bv[i] * 19) * dt; this.bend[i] = clamp(this.bend[i] + this.bv[i] * dt, -1.3, 1.3); }
    if (this.mode === 'air') this.stepAir(dt, w); else if (this.mode === 'settle') this.stepSettle(dt); else if (this.mode === 'water') { if (this.kind() === 'nymph') this.stepNymph(dt); else this.stepWater(dt); if (this.mode === 'water') this.spit(); } else if (this.mode === 'fight') this.stepFight(dt); else if (this.mode === 'carry') this.stepCarry();
    this.stepTrout(dt); this.reelV += ((this.reelA || 0) / Math.max(dt, .004) - this.reelV) * Math.min(1, dt * 7); this.reelA = 0;
    for (const p of this.drops) { p[4] -= 9.8 * dt; p[0] += p[3] * dt; p[1] += p[4] * dt; p[2] += p[5] * dt; p[7] += dt; } this.drops = this.drops.filter(p => p[1] > -.05 && p[7] < 1.5);
    const spot = () => { for (let i = 0; i < 12; i++) { const a = this.r.yaw + rnd(-1.1, 1.1), r = rnd(3, 17), x = this.x + Math.sin(a) * r, z = this.z + Math.cos(a) * r; if (this.W.sample(x, z)[0] < -.4) return [x, z]; } return [this.x, this.z]; };
    for (const l of this.leaves) { const c = this.flow(l[0], l[1]); l[0] += c[0] * dt; l[1] += c[1] * dt; l[2] += dt * .3; if (l[4] || Math.hypot(l[0] - this.x, l[1] - this.z) > 20 || this.W.sample(l[0], l[1])[0] > -.1) { [l[0], l[1]] = spot(); l[4] = 0; } }
    for (const d of this.duns) { d[3] += dt; const c = this.flow(d[0], d[2]); if (d[1] <= 0) { d[0] += c[0] * dt; d[2] += c[1] * dt; if (d[3] > 7) d[1] = .01; } else { d[1] += dt * .28; d[0] += Math.sin(d[3] * 9) * dt * .7; d[2] += Math.cos(d[3] * 7) * dt * .5; } if (d[4] || d[1] > 2.6 || Math.hypot(d[0] - this.x, d[2] - this.z) > 19) { const p = spot(); d[0] = p[0]; d[2] = p[1]; d[1] = 0; d[3] = rnd(0, 6.5); d[4] = 0; } }
  }
  stepCarry() { const T = this.tip(), B = this.butt(), d = this.tipDir(); this.n = this.n.map((_, i) => { const s = i / (N - 1); return [mix(T[0], B[0] + d[0] * .35, s), mix(T[1], B[1] + d[1] * .35, s) - Math.sin(Math.PI * s) * .05, mix(T[2], B[2] + d[2] * .35, s)]; }); }
  stepAir(dt, w) {
    if (this.u < 1) this.u = Math.min(1, this.u + dt / this.T); else this.over += dt;
    let P = this.airShape();
    if (this.old) { this.blend += dt / .30; const b = ease(clamp(this.blend, 0, 1)); P = P.map((p, i) => p.map((x, j) => mix(this.old[i][j], x, clamp(b * 1.6 - (i / N) * .6, 0, 1)))); if (this.blend >= 1) this.old = null; }
    this.n = P;
    if (this.dir > 0 && this.u >= 1 && this.over > .20 && w < 1.2) { // nobody pulled it back, so it falls
      const q = clamp(this.score, .1, 1), g = this.mark(), T = this.tip(); this.mode = 'settle'; this.st = 0; this.from = P; this.layLine(Math.atan2(g[0] - T[0], g[1] - T[2]), Math.hypot(g[0] - T[0], g[1] - T[2]), q); this.to = this.n; this.n = P; this.q = q; this.stat.casts++;
    }
    if (this.dir < 0 && this.over > 1.5) { this.say('Come forward now, and stop the rod high.', 1); if (this.over > 2.6) { this.score = .2; this.aim = this.H; this.dir = 1; this.u = 1; this.over = 1; } }
  }
  stepSettle(dt) {
    this.st += dt / .75; const e = clamp(this.st, 0, 1);
    this.n = this.to.map((p, i) => { const g = clamp(e * 1.5 - (1 - i / N) * .3, 0, 1), s = ease(g); return [mix(this.from[i][0], p[0], s), mix(this.from[i][1], 0, g * g), mix(this.from[i][2], p[2], s)]; });
    if (e >= 1) {
      const f = this.fly(); this.mode = 'water'; this.moved = 0; if (this.W.sample(f[0], f[2])[0] > -.1) { this.say('That one landed in the grass. Turn toward the water.'); } this.free = 0; this.dragT = 0; this.drift = 0; this.r.ripple(f[0], f[2], mix(1.1, .38, this.q)); this.snd.plop(mix(.8, .15, this.q));
      if (this.q < .4) { for (const t of this.trout) if (t.f && Math.hypot(t.f.x - f[0], t.f.z - f[2]) < 3.2) { t.sulk = 10; } this.splash(f[0], f[2], .8); this.say('It landed in a heap. Smooth stroke, firm stop, high tip.'); }
      const kd = this.kind(); this.hang = 0; this.lp = undefined; this.pull = 0; if (kd === 'nymph') this.dropNymph(f[0], f[2]);
      if (this.q >= .4 && kd !== 'dry') this.say(kd === 'wet' ? 'On the water. Keep the line tight.' : kd === 'nymph' ? 'Sinking. Tip up, follow it down.' : 'Let it sink a moment, then strip.', 1);
      else if (this.q >= .4) { const n = this.near(f); this.say(n < 1.6 ? 'On the water, right in the lane. Watch the fly.' : 'On the water. Watch how the current takes the line.', 1); }
    }
  }
  near(f) { return Math.min(99, ...this.trout.map(t => { const [a, c] = this.rel(f, t); return Math.hypot((a + .7) * .6, c); })); }
  rel(g, t) { const P = t.f || t, c = this.flow(P.x, P.z), v = Math.hypot(...c) || 1, dx = g[0] - P.x, dz = g[2] - P.z; return v < .1 ? [-.4, Math.hypot(dx, dz)] : [(dx * c[0] + dz * c[1]) / v, (dx * c[1] - dz * c[0]) / v]; } // along the current, across it
  flow(x, z) { const m = this.W.sample(x, z); if (m[0] > 0) return [0, 0]; let k = 1; for (const r of this.W.rocks) { const dx = x - r[0], dz = z - r[1]; if (Math.abs(dx) > 5 || Math.abs(dz) > 5) continue; const v = Math.hypot(m[1], m[2]) || 1, a = (dx * m[1] + dz * m[2]) / v, c = Math.abs(dx * m[2] - dz * m[1]) / v; if (a > 0 && a < 3.6 && c < r[2] * .8) k *= mix(.25, 1, a / 3.6); } return [m[1] * k, m[2] * k]; }
  stepWater(dt) {
    const n = this.n, T = this.tip(), seg = this.L / (N - 1), M = this.mending; const f = this.fly(), fx = f[0], fz = f[2];
    for (let i = 1; i < N; i++) { const p = n[i], v = this.v[i], c = this.flow(p[0], p[2]), heavy = i < N - 4 ? 5 : 9; v[0] += (c[0] - v[0]) * Math.min(1, dt * heavy); v[1] += (c[1] - v[1]) * Math.min(1, dt * heavy); if (p[1] > .05) { v[0] *= .9; } p[0] += v[0] * dt; p[2] += v[1] * dt; }
    let mh = null;
    if (M) { M.t += dt / .62; const e = clamp(M.t, 0, 1), de = ease(e) - ease(clamp(M.t - dt / .62, 0, 1)); mh = Math.sin(Math.PI * e); for (let i = 1; i < N; i++) { const s = i / (N - 1), a = Math.sin(Math.PI * clamp(s * 1.12, 0, 1)) ** 1.2; n[i][0] += Math.cos(this.H) * M.d * M.a * a * de; n[i][2] -= Math.sin(this.H) * M.d * M.a * a * de; } if (M.t >= 1) { this.mending = null; this.free = Math.max(this.free, .3); } }
    const touch = Math.min(this.L * .55, T[1] * 1.35 + .6), Y = i => { const s = i * seg; return s < touch ? T[1] * (1 - s / touch) ** 1.7 : 0; };
    n[0] = T.slice(); let pull = 0;
    for (let it = 0; it < 14; it++) for (let i = 1; i < N; i++) {
      const a = n[i - 1], b = n[i], dy = Y(i) - Y(i - 1), m = Math.sqrt(Math.max(1e-5, seg * seg - dy * dy)), dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1e-5;
      if (l > m) { const c = (l - m) / l, wa = i === 1 ? 0 : (i > N - 5 ? .62 : .5); a[0] += dx * c * wa; a[2] += dz * c * wa; b[0] -= dx * c * (1 - wa); b[2] -= dz * c * (1 - wa); if (i === N - 1) pull += l - m; }
    }
    n[0] = T.slice(); for (let i = 1; i < N; i++) { n[i][1] = Y(i) + (mh ? mh * .75 * Math.sin(Math.PI * clamp(i / (N - 1) * 1.15, 0, 1)) : 0); }
    for (const r of this.W.rocks) if (Math.hypot(r[0] - this.x, r[1] - this.z) < 22) for (let i = 4; i < N; i++) { const dx = n[i][0] - r[0], dz = (n[i][2] - r[1]) * 1.6, l = Math.hypot(dx, dz); if (l < r[2] * .9 && n[i][1] < .1) { n[i][0] = r[0] + dx / l * r[2] * .9; n[i][2] = r[1] + dz / l * r[2] * .9 / 1.6; } }
    // drag is the fly moving differently from the water beneath it
    const g = this.fly(), gc = this.flow(g[0], g[2]), slip = Math.hypot((g[0] - fx) / dt - gc[0], (g[2] - fz) / dt - gc[1]); this.slip = mix(this.slip || 0, slip, Math.min(1, dt * 7)); this.drift += dt;
    const kd = this.kind(); if (kd === 'wet') return this.stepSwing(dt, g, gc); if (kd === 'streamer') return this.stepStrip(dt, g);
    if (this.slip > .40 && !M && this.drift > .5) { this.dragT += dt; this.free = 0; if (this.dragT > .5 && !this.warned && this.stat.casts && !this.take) { this.warned = 1; const v = Math.hypot(...gc) || 1, past = ((g[0] - this.x) * gc[0] + (g[2] - this.z) * gc[1]) / v; this.say(past > 6.5 ? 'The drift is done. Lift and cast again.' : `The fly is dragging. Mend: flick the rod tip ${this.up() < 0 ? 'left' : 'right'}, upstream.`); } if (Math.random() < dt * 9) this.r.ripple(g[0], g[2], .22); }
    else { this.free += dt; this.dragT = Math.max(0, this.dragT - dt * 2); if (this.free > .6) this.warned = 0; }
    // someone may be interested
    if (!this.take && !M && this.stat.casts) for (const t of this.trout) {
      if (t.sulk > 0 || t.f?.st !== 'hold') continue; const [al, ac] = this.rel(g, t); if (Math.abs(ac) < .95 && al > -1.4 && al < .7) {
        if (this.dragT > 1.2) { t.sulk = 6; this.on('refuse'); this.say('Refused. It saw the fly drag.'); break; }
        const M = match(this.tied, this.hatch, this.light); if (this.free > .5 && Math.random() < dt * 1.25 * (1.2 - Math.abs(ac) * .6)) {
          this.rise(t, Math.random() > .10 + M * 1.02 ? 'refuse' : 'take'); break; }
      }
    }
  }
  spit() { // too slow. On the swing the current often sets the hook for you
    const k = this.take; if (!k || this.t - k.t0 < k.win) return; this.take = null; if (k.kind === 'wet' && Math.random() < .65) { this.hook(k.f, 5); this.say('It hooked itself on the swing. Rod up!'); return; }
    k.f.sulk = 9.5; if (this.ny) this.ny.tw = 0; this.say({ dry: 'It spat the fly. Lift the moment you see the rise.', wet: 'It let go. Lift as soon as you feel the tug.', nymph: 'Gone. Lift the instant the sighter stops.', streamer: 'Missed it. Strip hard or lift when it hits.' }[k.kind]); this.missT = this.t, this.on('miss');
  }
  // ---------- trout
  hook(t, w) {
    if (w > 16 && Math.random() < .75) { t.sulk = 14; this.snd.snap(); this.on('snap'); this.say('Too hard. The leader parted. Just lift, don\u2019t yank.'); return; }
    const f = this.fly(); this.mode = 'fight'; t.gone = this.t + 240; this.fish = { x: f[0], z: f[2], y: 0, vx: 0, vz: 0, in: t.in, t, T: .5, hot: 0, slack: 0, st: 1, run: 1, plan: 0, ax: 0, az: 0, jump: 0, jumps: Math.random() < .45 ? 0 : Math.random() < .72 ? 1 : 2, T0: this.t, side: 1, hd: t.f?.yaw ?? Math.atan2(f[0] - this.x, f[2] - this.z) + rnd(-1.2, 1.2), tr: 0, ph: 0, amp: .3, bd: 0, dp: t.f ? clamp(t.f.dp, .05, .6) : .12, rl: 0, pt: 0, hs: 0, nx: Math.random() < .10 ? this.t + rnd(.35, .8) : 0 };
    this.L = Math.hypot(f[0] - this.tip()[0], f[2] - this.tip()[2]) + .4; this.splash(f[0], f[2], 1.2); this.snd.run(); this.on('hook'); this.say('Fish on! Rod up. Let it run, and wind when it tires.'); this.mending = null; this.trout = this.trout.filter(q => q !== t);
  }
  stepFight(dt) {
    const F = this.fish, T = this.tip(), pow = .55 + F.in * .055; F.plan -= dt;
    if (F.plan < 0) { F.run = Math.random() < F.st * .72 + .12; F.plan = F.run ? rnd(.9, 2.1) : rnd(1.1, 2.4); const a = rnd(-1.1, 1.25), ax = F.x - this.x, az = F.z - this.z, al = Math.hypot(ax, az) || 1, sd = Math.sin(a) * pow * (F.run ? 1.7 : .45), aw = Math.cos(a) * pow * (F.run ? 1.25 : .3) * (al > 19 ? -.5 : 1); F.ax = (az * sd + ax * aw) / al; F.az = (-ax * sd + az * aw) / al; if (F.run) { this.snd.run(); this.on('run'); if (F.jumps > 0 && !F.nx && Math.random() < .5) F.nx = this.t + rnd(.1, .7); } }
    if (F.nx && F.jumps < 1) F.nx = 0; if (F.nx && this.t > F.nx && !F.jump) { F.nx = 0; F.jumps--; F.jump = .001; F.side = F.ax * Math.cos(this.r.yaw) - F.az * Math.sin(this.r.yaw) < 0 ? 1 : -1; F.jv = 4.5 + F.in * .07; this.launch(F); this.splash(F.x, F.z, 1.6); this.snd.leap(); this.on('jump'); this.say(F.jumped ? 'Up it goes again!' : 'It’s in the air! Dip the rod to it.', 1); F.jumped = 1; }
    const e = F.st * .75 + .25, fw = this.flow(F.x, F.z); let dx = F.x - T[0], dz = F.z - T[2], l = Math.hypot(dx, dz) || 1;
    const rod = clamp(Math.sin(clamp(this.p, 0, 1.75)), .08, 1), reel = clamp(this.reelV, 0, 1.6);   // reel m/s
    const out = (F.vx * dx + F.vz * dz) / l;  // speed away from the angler
    // a raised rod gives; a flat rod doesn't. winding against a run is how leaders part
    const want = clamp(.26 + Math.max(0, out) * .30 * e + reel * (F.run ? .62 : .17) * (.5 + e * .6), 0, 1.6) * (1.42 - .55 * rod) * (.82 + F.in * .014); F.T += (want - F.T) * Math.min(1, dt * 6);
    if (this.p < .12 && !F.run) F.T *= 1 - dt * 3;
    F.vx += ((F.ax * e + fw[0] * .35) - F.vx) * Math.min(1, dt * 2.6); F.vz += ((F.az * e + fw[1] * .35) - F.vz) * Math.min(1, dt * 2.6);
    const hold = clamp(F.T, .15, 1) * (F.run ? .35 : .9) * (1.15 - e * .55); F.x += (F.vx - dx / l * hold * .5) * dt; F.z += (F.vz - dz / l * hold * .5) * dt;
    F.x -= dx / l * reel * dt * (F.run ? .25 : 1); F.z -= dz / l * reel * dt * (F.run ? .25 : 1); { const m = this.W.sample(F.x, F.z); if (m[0] > -.7) { const g = this.grad(F.x, F.z), k = (m[0] + .7) * 1.0; F.x -= g[0] * k; F.z -= g[1] * k; } }
    if (out > .5 && F.run && !reel) this.snd.click(out * dt, 1);
    F.st = clamp(F.st - dt * (.017 + F.T * .068) * (13 / (F.in + 3)), 0, 1);
    this.swim(F, dt, e, l, reel);
    if (F.jump) { F.jump += dt; F.y = F.jv * F.jump - 4.9 * F.jump * F.jump; if (F.y < 0) { F.jump = 0; F.y = 0; this.splash(F.x, F.z, 1.7); this.snd.leap(); if (F.jumps > 0 && Math.random() < .15) F.nx = this.t + rnd(.25, .5); if (F.T > .95 && Math.random() < .35) return this.lose('Thrown on the jump. Bow the rod toward a leaping fish.'); } else if (Math.random() < .5) this.drop(F.x + rnd(-.1, .1), F.y, F.z, .5); }
    else if (F.run && Math.random() < dt * 5) this.r.ripple(F.x, F.z, .55); else if (F.dp < .12 && Math.random() < dt * 20 * F.hs) { this.r.ripple(F.x, F.z, .5); for (let i = 0; i < 3; i++) this.drop(F.x + rnd(-.2, .2), .05, F.z + rnd(-.2, .2), .55); }
    F.hot = F.T > 1 ? F.hot + dt * (F.T > 1.25 ? 2 : 1) : Math.max(0, F.hot - dt * 1.4); F.slack = F.T < .19 ? F.slack + dt : Math.max(0, F.slack - dt);
    if (F.T > .95 && !F.w1) { F.w1 = 1; this.say('Too tight. Stop winding and let it run.'); } if (this.p < .3 && !F.w2 && this.t - F.T0 > 2) { F.w2 = 1; this.say('Get the rod up. The bend protects the leader.'); } if (F.st < .3 && !F.w3) { F.w3 = 1; this.say('It\u2019s tiring. Wind it in.'); }
    if (F.hot > .85) { this.snd.snap(); this.on('snap'); return this.lose('The leader broke. That one is still out there.'); } if (F.slack > 1.4) return this.lose('Slack line. The hook fell out.');
    // line runs tight from tip to fish
    l = Math.hypot(F.x - T[0], F.z - T[2]); this.L = l + .3; const M = spine(this.body(F))[0].P; if (M[1] < 0) { const u = T[1] / (T[1] - M[1]); M[0] = mix(T[0], M[0], u); M[2] = mix(T[2], M[2], u); M[1] = 0; } for (let i = 0; i < N; i++) { const s = i / (N - 1), sag = (1 - clamp(F.T, 0, 1)) * .5 * Math.sin(Math.PI * s); this.n[i] = [mix(T[0], M[0], s), Math.max(0, mix(T[1], M[1], s) - sag), mix(T[2], M[2], s)]; }
    this.on('tension', F.T);
    if (l < 3.6 && F.st < .5 || (F.st < .12 && l < 4.6)) this.land();
  }
  // ---- how a hooked trout moves: it goes where it wants, or where the line lets it, and its whole body shows which
  swim(F, dt, e, l, reel) {
    const T = this.tip(), pull = Math.atan2(T[0] - F.x, T[2] - F.z), sp = Math.hypot(F.vx, F.vz), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), t = this.t;
    F.hs += ((F.run ? .25 : .35 + .65 * e) - F.hs) * Math.min(1, dt * 3); F.ph += dt * (F.jump ? 26 : 5 + sp * 5 + (F.run ? 9 : 4 * e));
    if (F.jump) { F.yaw += F.ys * dt; F.rl += F.rs * dt; const v = F.jv - 9.8 * F.jump; F.pt += (Math.atan2(v, F.fw) - F.pt) * Math.min(1, dt * 9); F.bd = Math.sin(F.jump * F.wh + F.w0) * 1.25; F.amp = .30; F.ar = Math.cos(F.jump * 5) * .35; F.hd = F.yaw; F.dp = 0; return; }
    // running, it points where it's going; held, it's turned toward the rod and shakes its head against it
    const want = F.run && sp > .2 ? Math.atan2(F.vx, F.vz) : pull + (Math.sin(t * 1.7 + F.T0) * (.35 + 1.1 * e) + Math.sin(t * 8.5) * .5 * F.hs) * (reel > .1 ? .38 : 1), d = wrap(want - F.hd), tr = Math.max(-5.5, Math.min(5.5, d * (F.run ? 5 : 4))); F.tr += (tr - F.tr) * Math.min(1, dt * 9); F.hd = wrap(F.hd + F.tr * dt); F.yaw = F.hd;
    F.bd += (F.tr * .24 + Math.sin(t * 9.5) * .45 * F.hs * (F.run ? .2 : 1) - F.bd) * Math.min(1, dt * 10); F.amp += ((.10 + .16 * e + (F.run ? .10 : 0)) - F.amp) * Math.min(1, dt * 4); F.ar = 0;
    const deep = Math.min(.62, this.W.sample(F.x, F.z)[3] * .6), big = this.fishLen(F) * .09, dp = F.nx && F.nx - t < .35 ? 0 : F.run ? big * .9 + deep * (.35 + .5 * e) : big * (.62 + .5 * e) + Math.sin(t * 2.6) * .07 * (1 + e) - .02, o = F.dp; F.dp += (dp - F.dp) * Math.min(1, dt * (F.nx && F.nx - t < .35 ? 11 : 2.2)); F.pt += (clamp((o - F.dp) / Math.max(dt, .001) * .9, -.6, .6) + (F.run ? 0 : F.T * .22) - F.pt) * Math.min(1, dt * 5);
    const lean = clamp(-F.tr * .07 + Math.sin(t * 8.5) * .06 * F.hs, -.30, .30); F.rl = wrap(F.rl); F.rl += (lean - F.rl) * Math.min(1, dt * 9);   // it keeps its back up, and only banks a little into a turn
  }
  launch(F) { const c = this.r.yaw + (F.side > 0 ? -1 : 1) * rnd(.5, 2.3); F.yaw = c; F.ys = rnd(-1.6, 1.6); F.rs = rnd(1.2, 6.5) * (Math.random() < .5 ? -1 : 1); F.wh = rnd(9, 14); F.w0 = rnd(0, 6); F.fw = rnd(1.1, 2.1); F.pt = 1.1; F.rl = rnd(-.4, .4); F.bd = 0; F.ph ??= 0; }
  sun(r) { const s = { morning: [-.35, .75, -.35], noon: [-.30, .90, -.30], evening: [-.62, .52, -.45] }[this.light], c = Math.cos(r.yaw), n = Math.sin(r.yaw); return [s[0] * c + s[2] * n, s[1], s[2] * c - s[0] * n]; }
  body(F) { return { x: F.x, z: F.z, y: F.jump || F.y > 0 ? F.y + .06 : -F.dp, len: this.fishLen(F), yaw: F.yaw ?? F.hd ?? 0, pitch: F.pt || 0, roll: F.rl || 0, phase: F.ph || 0, amp: F.amp ?? .2, bend: F.bd || 0, arch: F.ar || 0, flare: F.jump ? 1 : 0, gape: this.gape(F) }; }
  gape(F) { // the mouth: wide on a jump or a take, worked open by the hook, otherwise just breathing
    const t = this.t, k = F.in || 0; if (F.jump) return .55 + .35 * Math.sin(t * 9 + k); if (F === this.fish) return .20 + .18 * Math.sin(t * 3.1) + .30 * clamp(F.T || 0, 0, 1); if (F.st === 'rise') return clamp((.22 - F.dp) / .16, 0, 1) * .85 + .05; return .06 + .05 * Math.sin(t * 2.6 + k * 3);
  }
  lose(msg) { const F = this.fish; this.home(F.t, F, F.x, F.z, 45); this.fish = null; this.mode = 'carry'; this.hookLock = this.t + .8; this.say(msg); this.on('lost'); }
  land() { const F = this.fish; this.mode = 'landed'; this.count++; this.snd.net(); this.on('landed', { inches: Math.round(F.in * 4) / 4, secs: Math.round(this.t - F.T0), jumps: F.jumps, reach: REACHES[this.ri][0], x: this.x, z: this.z, fly: this.tied }); }
  release() { if (this.mode !== 'landed') return; { const F = this.fish, x = this.x + Math.sin(this.H) * 1.6, z = this.z + Math.cos(this.H) * 1.6; F.yaw = this.H; this.home(F.t, F, x, z, 100); if (F.t?.f) { F.t.f.slow = 1; F.t.fled = 1; this.flee(F.t); } } this.fish = null; this.mode = 'carry'; this.hookLock = this.t + .8; this.snd.gulp(.5); this.r.ripple(this.x + Math.sin(this.H) * 2, this.z + Math.cos(this.H) * 2, 1); }
  // drawn larger than life, the way every angler remembers it
  fishLen(F = this.fish) { const d = Math.hypot(F.x - this.x, F.z - this.z); return F.in * .0254 * 2.35 * Math.pow(Math.max(1, d / 4), .5); }
  drawNymph(r) { // fine leader, a bright sighter you can read, and the last of it fading into the deep
    const n = this.n, K = this.ny.K, a = K * .42 | 0, w = Math.max(1, (K * .30 / 4) | 0), E = n[K - 1], f = n[N - 1]; r.ribbon(n.slice(0, K), .0016, PAPER, .8, 1, 1.0, 2); r.ribbon(n.slice(K - 1).map(p => [p[0], p[1] * .55, p[2]]), .0016, [.90, .84, .70], i => .42 * (1 - i / 11), 0, .9, 2);
    for (let i = 0; i < 4; i++) r.ribbon(n.slice(a + i * w, a + (i + 1) * w + 1), .0045, i % 2 ? [.78, .86, .20] : [.95, .36, .10], 1, 0, 2.6, 6);
    r.dot(E[0], .012, E[2], .03, PAPER, .8, 1.4); r.dot(f[0], f[1] * .55, f[2], .03, FC[this.tied] || [.5, .4, .2], clamp(.8 - this.ny.d * .4, .2, .8), 1.6);
  }
  // the bow of the canoe ahead of you: cedar planking, ribs, ash gunwales, blue outside
  hull(r) {
    const B = this.boat, s = Math.sin(B.h), c = Math.cos(B.h), rock = Math.sin(this.bob * .8) * .02, P = (f, w, y) => [B.x + s * f + c * w, y + w * rock + Math.sin(this.bob) * .008, B.z + c * f - s * w];
    const half = f => .47 * Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, f) / 3.05, 2.3)), .8), rim = f => .30 + .30 * Math.pow(Math.max(0, f) / 3.05, 3), keel = f => -.03 + .30 * Math.pow(Math.max(0, f) / 3.05, 6), sec = [[-1, 1], [-.97, .55], [-.80, .2], [-.4, .03], [0, 0], [.4, .03], [.80, .2], [.97, .55], [1, 1]];
    const at = (f, i) => { const h = half(f), a = keel(f), b = rim(f); return P(f, sec[i][0] * h, a + (b - a) * sec[i][1]); }; const L = { morning: .95, noon: 1.05, evening: .78 }[this.light];
    for (let k = 20; k >= 0; k--) { const f0 = .5 + k * .12, f1 = f0 + .125; for (const i of [0, 7, 1, 6, 2, 5, 3, 4]) { const lit = (i < 4 ? .62 + i * .10 : 1.12 - (i - 4) * .08) * L, t = .90 + .2 * ((i * 7 + k * 3) % 5) / 5; r.plank(at(f0, i), at(f0, i + 1), at(f1, i), at(f1, i + 1), [.66 * lit * t, .42 * lit * t, .22 * lit * t], k * .12 + i); }
      const w = .035; for (let i = 0; i < 8; i++) { const lit = (i < 4 ? .8 : 1.05) * L; r.plank(at(f0, i), at(f0, i + 1), at(f0 + w, i), at(f0 + w, i + 1), [.82 * lit, .60 * lit, .36 * lit], i); } }
    const G = [...Array(22)].map((_, i) => .45 + i * .1238); for (const sd of [-1, 1]) { r.ribbon(G.map(f => P(f, sd * (half(f) + .035), rim(f) - .02)), .030, [.20 * L, .42 * L, .62 * L], 1, 0); r.ribbon(G.map(f => P(f, sd * half(f), rim(f) + .01)), .017, [.86 * L, .66 * L, .40 * L], 1, 0); }
    r.plank(P(2.42, -half(2.42), rim(2.42) + .012), P(2.42, half(2.42), rim(2.42) + .012), P(3.03, -.012, rim(3.03) + .014), P(3.03, .012, rim(3.03) + .014), [.60 * L, .36 * L, .18 * L], 3); r.ribbon([P(1.5, -half(1.5), rim(1.5) - .03), P(1.5, half(1.5), rim(1.5) - .03)], .035, [.74 * L, .52 * L, .29 * L], 1, 0);
  }
  // ---------- draw
  draw(r, light) {
    const dark = [.13, .11, .09], n = this.n;
    if (this.boat.aboard) this.hull(r);
    const A = INSECTS[Object.entries(this.hatch).sort((a, b) => b[1] - a[1])[0][0]].adult; for (const d of this.duns) { const f = d[1] > 0 ? .5 + .5 * Math.abs(Math.sin(d[3] * 22)) : 1; r.dot(d[0], d[1] + .035, d[2], .020 * f + .006, A, .9, 1.1); }
    for (const l of this.leaves) { const c = [[.78, .36, .12], [.86, .62, .18], [.62, .20, .10]][l[3] * 3 | 0], a = l[2], w = .055; r.ribbon([[l[0] - Math.cos(a) * w, .005, l[1] - Math.sin(a) * w], [l[0], .012, l[1]], [l[0] + Math.cos(a) * w, .005, l[1] + Math.sin(a) * w]], i => i === 1 ? .036 : .006, c, .95, 0, 1.3); }
    const S = this.sun(r), F = this.fish;
    if (F && this.mode === 'fight') { drawTrout(r, this.body(F), S);
      const sp = Math.hypot(F.vx, F.vz); if (!F.jump && sp > .35 && F.dp < .34) { const L = this.fishLen(F), hx = F.vx / sp, hz = F.vz / sp, w = Math.min(1, sp / 1.6); for (const k of [-1, 1]) for (const [g, al] of [[1, .8], [.62, .45]]) r.ribbon([0, .3, .65, 1].map(q => { const b = q * L * (1.3 + w) * g, o = k * (.05 + q * L * .42) * g; return [F.x + hx * (L * .5 - b) + hz * o, .012, F.z + hz * (L * .5 - b) - hx * o]; }), .013, PAPER, i => al * w * (1 - i / 3.4), 1, 1.3, 4); } }
    for (const l of this.trout) if (l.f?.jump) drawTrout(r, this.body(l.f), S);
    const cy = Math.cos(r.yaw), sy = Math.sin(r.yaw), kd = this.kind(), wet = this.mode === 'water'; if (this.chase && wet) { const c = this.chase; const hx = Math.sin(c.yaw || 0), hz = Math.cos(c.yaw || 0), cl = this.fishLen(c); for (const k of [-1, 1]) r.ribbon([0, .5, 1].map(q => [c.x + hx * cl * .45 - hx * q * cl * 1.2 + hz * k * q * .30, .01, c.z + hz * cl * .45 - hz * q * cl * 1.2 - hx * k * q * .30]), .010, PAPER, i => .85 - i * .33, 1, 1.4, 3); }
    if (wet && kd === 'nymph') { this.drawNymph(r); } else {
    // fly line: paper scraped bare over the water, a soft grey against the sky
    const inAir = this.mode === 'air' || this.mode === 'settle'; const W = n.map(p => p);
    if (!inAir && this.mode !== 'carry') r.ribbon(n.filter(p => p[1] < .03).map(p => [p[0], 0, p[2]]), .006, [.06, .05, .04], .45, 0, 1.0, 9, -2.2);
    const horizon = p => { return (p[1] - r.ey) / Math.hypot(p[0] - r.ex, p[2] - r.ez) > .07; };
    const lineCol = i => horizon(W[i]) ? [.985, .965, .90] : PAPER; const cut = N - 7;
    if (inAir) r.ribbon(W.slice(0, cut + 1), .006, [.25, .23, .22], i => horizon(W[i]) ? .5 : 0, 0, 1.0, 3, 1.4);
    r.ribbon(W.slice(0, cut + 1), .0055, lineCol, .97, 1, 1.5, 4); r.ribbon(W.slice(cut), .002, lineCol, .6, 1, .75, 2);
    const f = this.fly(); if (wet && kd === 'wet') { if (!this.take) r.dot(f[0], -.04, f[2], .034, FC[this.tied], .75, 1.9); }
    else if (wet && kd === 'streamer') { const p = this.n[N - 4], w = (p[0] - f[0]) * cy - (p[2] - f[2]) * sy; if (Math.abs(w) > .02) this.fs = w; r.fish(f[0], -.03, f[2], Math.max(.42, .042 * Math.hypot(f[0] - this.x, f[2] - this.z)), 0, Math.sin(this.t * 18) * (this.pull > .02 ? .5 : .12), this.fs > 0, SC[this.tied], 1); }
    else if (wet && !this.take || inAir) { r.dot(f[0], f[1] + .035, f[2], .036, PAPER, 1, 2.8); r.dot(f[0] - .02, f[1] + .012, f[2], .03, FC[this.tied] || [.80, .20, .11], 1, 2.2); r.dot(f[0] + .025, f[1] + .008, f[2], .016, dark, 1, 1.3); }
    }
    for (const p of this.drops) r.dot(p[0], Math.max(0, p[1]), p[2], p[6], PAPER, .95, 1);
    if (this.ring && (this.mode === 'air' || this.mode === 'settle') && this.stat.casts + this.casts > 0) { // a scraped ring where the fly will fall; ragged when the timing is
      const g = this.mode === 'settle' ? [this.to[N - 1][0], this.to[N - 1][2]] : this.mark(), k = this.mk = this.mk ? [mix(this.mk[0], g[0], .16), mix(this.mk[1], g[1], .16)] : g; if (this.W.sample(k[0], k[1])[0] < .3) { const q = clamp(this.score, .1, 1), R0 = mix(1.1, .48, q); for (const [rr, al] of [[R0, .9], [R0 * .45, .55]]) r.ribbon(Array.from({ length: 33 }, (_, i) => { const a = i / 32 * 6.2832, w = 1 + Math.sin(a * 5 + 1) * .22 * (1 - q); return [k[0] + Math.sin(a) * rr * w, .01, k[1] + Math.cos(a) * rr * w]; }), .012, PAPER, al, 1, 1.4, 4); }
    } else this.mk = null;
    // rod: split cane, silk wraps, cork
    const P = this.rodPts(22), k = P.length - 1, wd = i => mix(.0088, .0021, (i / k) ** .8); r.ribbon(P, i => wd(i) * 1.12, [.20, .11, .05], 1, 0, 1.7);
    r.ribbon(P.map(p => [p[0] - .0022, p[1] + .0022, p[2]]), i => wd(i) * .62, [.60, .39, .19], 1, 0, .9); r.ribbon(P.map(p => [p[0] - .0042, p[1] + .0042, p[2]]), i => wd(i) * .13, [.93, .80, .57], .5, 0, .75);
    for (const g of [2, 5, 8, 11, 14, 16, 18, 20, 21]) { const a = P[g], b = P[g + 1], h = .16, m = x => a.map((v, i) => mix(v, b[i], x)); r.ribbon([m(0), m(h)], wd(g) * 1.25, [.60, .13, .08], 1, 0, 1.9); r.ribbon([m(h * .2).map((v, i) => i === 1 ? v - .006 : v), m(h * .8).map((v, i) => i === 1 ? v - .013 : v)], .0015, [.30, .28, .27], 1, 0, .7); }
    const bt = P[0], dd = this.tipDir(), g = (a, b) => [bt.map((v, i) => v + dd[i] * a), bt.map((v, i) => v + dd[i] * b)];
    r.ribbon(g(-.30, .02), .0145, [.74, .53, .32], 1, 0); r.ribbon(g(.015, .045), .0105, [.55, .56, .58], 1, 0);
  }
}
Object.assign(Sim.prototype, Methods, Shoal);
