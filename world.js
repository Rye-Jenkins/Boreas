// The river as a place. Metres. It runs roughly toward +z; heading 0 looks downstream.
const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const BANK = .35;   // height of the bank above the water
// name, start, half width, depth, current, boulders per 10 m, how open the banks are, bottom life
export const REACHES = [
  ['The Landing', 0, 10.5, 1.1, .62, .5, .75, { olive: 3, caddis: 2 }],
  ['Alder Riffle', 95, 10, .42, 1.15, 1.1, .8, { stone: 3, caddis: 3, olive: 1 }],
  ['Boulder Run', 160, 11, 1.15, .95, 2.2, .35, { drake: 4, stone: 2 }],
  ['Cedar Pool', 255, 14, 2.1, .38, .5, .15, { october: 4, olive: 1 }],
  ['The Narrows', 345, 6.8, 1.35, 1.2, 1.5, .1, { stone: 4, drake: 2 }],
  ['Birch Flat', 410, 12.5, .7, .55, .6, .9, { olive: 4, midge: 2 }],
  ['Kettle Riffle', 490, 9.5, .40, 1.1, 1.3, .5, { caddis: 4, stone: 1 }],
  ['The Stillwater', 560, 14, 1.7, .22, .2, .6, { october: 3, midge: 3 }],
  ['Loon Pond', 660, 46, 2.6, .05, .06, .9, { midge: 4, drake: 1 }]];
export const LEN = 790, CELL = .5;

export class World {
  constructor(seed = 7) {
    let a = seed * 7919; const R = this.R = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }, U = (p, q) => p + (q - p) * R();
    const nz = Array.from({ length: 512 }, R); const n1 = this.n1 = x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return mix(nz[i & 511], nz[(i + 1) & 511], u); };
    // the river's line
    this.C = []; let x = 0, z = 0; for (let s = 0; s <= LEN; s++) { const h = .55 * Math.sin(s / 62 + .4) + .30 * Math.sin(s / 27 + 2) * sm(0, 60, s) * (1 - sm(560, 640, s)); this.C.push([x, z, h]); x += Math.sin(h); z += Math.cos(h); }
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [p, q] of this.C) { x0 = Math.min(x0, p); x1 = Math.max(x1, p); z0 = Math.min(z0, q); z1 = Math.max(z1, q); }
    this.x0 = x0 - 85; this.z0 = z0 - 50; this.w = Math.ceil((x1 + 85 - this.x0) / CELL); this.h = Math.ceil((z1 + 60 - this.z0) / CELL);
    this.map = new Float32Array(this.w * this.h * 4); this.S = new Float32Array(this.w * this.h); let g = 0;
    for (let j = 0; j < this.h; j++) for (let i0 = 0; i0 < this.w; i0++) { // walk the grid back and forth so the nearest point moves only a little each step
      const i = j & 1 ? this.w - 1 - i0 : i0, px = this.x0 + (i + .5) * CELL, pz = this.z0 + (j + .5) * CELL; let d = this.d2(g, px, pz);
      for (const st of [16, 4, 1]) for (; ;) { const u = Math.min(LEN, g + st), v = Math.max(0, g - st), du = this.d2(u, px, pz), dv = this.d2(v, px, pz); if (du < d && du <= dv) { g = u; d = du; } else if (dv < d) { g = v; d = dv; } else break; }
      const [cx, cz, h] = this.C[g], o = (px - cx) * Math.cos(h) - (pz - cz) * Math.sin(h), al = (px - cx) * Math.sin(h) + (pz - cz) * Math.cos(h), s = g + clamp(al, -1, 1), rr = this.at(s), side = Math.sign(o) || 1;
      let e = Math.hypot(px - cx, pz - cz); if (g === 0 && al < -.5) e = Math.hypot(o, 0); // upstream it simply goes on
      const W = this.half(s, side, rr), sd = e - W, k = clamp(1 - e / W, 0, 1), end = g >= LEN && al > .5 ? 1 : 0;
      const bend = this.curve(s) * side, v = rr[4] * Math.pow(clamp(k * (1.6 - bend * 5), 0, 1), .55) * (1 - end), dep = rr[3] * Math.pow(clamp(k * (1.7 - bend * 6), 0, 1), .75), q = (j * this.w + i);
      this.map[q * 4] = sd; this.map[q * 4 + 1] = Math.sin(h) * v; this.map[q * 4 + 2] = Math.cos(h) * v; this.map[q * 4 + 3] = dep; this.S[q] = s;
    }
    // ---- what stands in it and beside it
    this.sprites = []; this.rocks = []; this.stones = []; this.lies = []; this.trunks = []; const put = (n, x, z, h, y, k = {}) => { this.sprites.push({ n, x, z, h, y, f: R() < .5, d: k.d ?? 1, w: k.w ?? 0, ...k }); };
    const place = (s, side, out) => { const [cx, cz, h] = this.C[clamp(Math.round(s), 0, LEN)], W = this.half(s, side, this.at(s)) + out; return [cx + Math.cos(h) * W * side, cz - Math.sin(h) * W * side]; };
    this.place = place;
    for (let s = -8; s < LEN + 4; s += .1) { // boulders, seeded by reach
      if (s < 24 || R() > this.at(s)[5] * .01) continue; const side = R() < .5 ? -1 : 1, W = this.half(s, side, this.at(s)), [px, pz] = place(s, side, -U(1.6, W * 1.05)); if (this.rocks.some(r => Math.hypot(r[0] - px, r[1] - pz) < 3.4)) continue;
      const w = U(.55, 1.65); this.rocks.push([px, pz, w, w * U(.45, .66)]); put('rock' + (R() * 3 | 0), px, pz, w * U(.50, .68), -.04, { rock: 1, wide: w * 2 });
    }
    this.start = { s: 46, side: 1 }; // a tidy first view: three stones where you'd want them
    for (const [s, o, w] of [[58, -2.5, 1.25], [66, 2.2, .8], [74, -4.6, 1.5]]) { const [cx, cz, h] = this.C[s], px = cx + Math.cos(h) * o, pz = cz - Math.sin(h) * o; this.rocks.push([px, pz, w, w * .55]); put('rock' + (s % 3), px, pz, w * .58, -.04, { rock: 1, wide: w * 2 }); }
    for (const side of [-1, 1]) for (let s = -30; s < LEN + 30; s++) {
      const r = this.at(clamp(s, 0, LEN)), op = clamp(r[6] + (n1(s * .045 + side * 40 + 90) - .5) * 1.1, 0, 1), P = o => { if (s >= 0 && s <= LEN) return place(s, side, o); const e = s < 0 ? 0 : LEN, [x, z] = place(e, side, o), h = this.C[e][2]; return [x + Math.sin(h) * (s - e), z + Math.cos(h) * (s - e)]; };
      if (R() < .75) { const [x, z] = P(U(-.05, .5)); put('grass', x, z, U(.35, .75), BANK - .06, { w: 1 }); } if (R() < .4) { const [x, z] = P(U(.6, 3)); put(R() < .5 ? 'grass' : 'fern', x, z, U(.4, .8), BANK - .04, { w: 1 }); }
      if (R() < .13 + op * .16) { const [x, z] = P(U(.3, 2.2)); put('alder', x, z, U(1.2, 2.3), BANK - .1, { w: 1 }); }
      if (s % 2 === 0 && R() < mix(.62, .13, op)) { const [x, z] = P(U(1.4, 6)); const n = ['spruceA', 'spruceB', 'spruceC', 'spruceA', 'spruceB', 'pine', 'birch', 'birch', 'mapleR', 'mapleG', 'snag', 'tamarack'][R() * 12 | 0]; const h = n === 'pine' ? U(12, 17) : n[0] === 'm' ? U(4.5, 7.5) : n === 'birch' ? U(7, 10) : U(6, 12.5); put(n, x, z, h, BANK - .1, { w: .35 }); this.trunks.push([x, z]); }
      if (R() < .10) { const [x, z] = P(U(7, 13)); put(['spruceA', 'spruceB', 'spruceC', 'pine', 'tamarack', 'birch', 'mapleG'][R() * 7 | 0], x, z, U(7, 13), BANK - .1, { w: .2 }); }
      if ((s + 40) % 8 === 0) { const [x, z] = P(U(mix(8, 15, op), mix(11, 21, op))); put(R() < .55 ? 'clumpA' : 'clumpB', x, z, U(8, 11.5), BANK - .3); }
      if ((s + 40) % 11 === 0) { const [x, z] = P(U(26, 36)); put(R() < .7 ? 'clumpA' : 'clumpB', x, z, U(10, 14), BANK - .3); }
      if (s > 60 && s < 650 && R() < .012) { const [x, z] = P(-.7); put('log', x, z, 1.3, -.12, { log: 1 }); this.lie(x, z, 1.35); }
    }
    for (let q = 0; q < 20; q++) { const h = this.C[LEN][2] + (q - 9.5) * .17, [cx, cz] = this.C[LEN]; for (const d of [54, 66]) put(R() < .5 ? 'clumpA' : 'clumpB', cx + Math.sin(h) * d * 1.02, cz + Math.cos(h) * d, U(9, 12), BANK - .3); }
    // loose stones in the shallows, the kind you can turn over
    for (let s = 30; s < LEN - 40; s += 3.5) for (const side of [-1, 1]) if (R() < .5) { const [x, z] = place(s + R() * 2, side, -U(.5, 1.9)); const w = U(.20, .32); const k = { n: 'rock' + (R() * 3 | 0), x, z, h: w * .62, y: -.03, f: R() < .5, d: 1, w: 0, wide: w * 2, stone: 1 }; this.sprites.push(k); this.stones.push(k); }
    // the current digs a pocket behind every boulder
    for (const r of this.rocks) { const m = this.sample(r[0], r[1]), v = Math.hypot(m[1], m[2]); if (v < .15) continue; const fx = m[1] / v, fz = m[2] / v, cx = r[0] + fx * (r[2] + 1), cz = r[1] + fz * (r[2] + 1), n = Math.ceil(3.2 / CELL), i0 = Math.floor((cx - this.x0) / CELL), j0 = Math.floor((cz - this.z0) / CELL); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const q = (clamp(j0 + j, 0, this.h - 1) * this.w + clamp(i0 + i, 0, this.w - 1)) * 4, dx = i * CELL, dz = j * CELL, a = dx * fx + dz * fz, b = dx * fz - dz * fx, g = Math.exp(-(a * a / 3.2 + b * b / 1.3)); if (this.map[q] < -.8) this.map[q + 3] = Math.max(this.map[q + 3], this.map[q + 3] * (1 - g) + g * Math.max(.85, this.map[q + 3] + .35)); } }
    // trout live where the current brings food past somewhere quiet, and deep enough to feel safe
    for (const r of this.rocks) { const m = this.sample(r[0], r[1]), v = Math.hypot(m[1], m[2]) || 1, fx = m[1] / v, fz = m[2] / v; this.lie(r[0] + fx * (r[2] + .9), r[1] + fz * (r[2] + .9), .7 + r[2] * .35 + m[3] * .2); }
    for (let s = 34; s < LEN - 6; s += 9) { const c = this.curve(s), side = c > 0 ? 1 : -1, r = this.at(s); if (Math.abs(c) > .008) { const [x, z] = place(s, side, -U(.9, 1.8)); this.lie(x, z, .8 + r[3] * .35); } if (R() < .45) { const [x, z] = place(s, R() < .5 ? -1 : 1, -U(2, 6)); this.lie(x, z, .55 + r[3] * .3); } }
    for (let i = 0; i < 24; i++) { const [cx, cz] = this.C[LEN - 90 + (R() * 80 | 0)], b = R() * 6.28, d = U(6, 34); this.lie(cx + Math.cos(b) * d, cz + Math.sin(b) * d, U(1, 1.7)); }
    this.sprites = this.sprites.filter(p => p.rock || p.stone || p.log || this.sample(p.x, p.z)[0] > (p.n === 'grass' || p.n === 'fern' ? -.25 : p.n[0] === 'c' ? 6.5 : .2)); this.trunks = this.trunks.filter(t => this.sample(...t)[0] > .2);
    this.grid = new Map(); this.sprites.forEach(p => { const k = this.key(p.x, p.z); (this.grid.get(k) || this.grid.set(k, []).get(k)).push(p); });
  }
  key(x, z) { return (Math.floor(x / 20) + 500) * 1000 + Math.floor(z / 20) + 100; }
  near(x, z, r) { const out = [], n = Math.ceil(r / 20); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const c = this.grid.get(this.key(x + i * 20, z + j * 20)); if (c) out.push(...c); } return out; }
  lie(x, z, q) { for (let i = 0; i < 9; i++) { const d = this.sample(x, z)[3]; if (d > .75) break; let b = null, bd = d + .02; for (let a = 0; a < 6.28; a += .785) { const e = this.sample(x + Math.sin(a) * .6, z + Math.cos(a) * .6)[3]; if (e > bd) { bd = e; b = a; } } if (b === null) break; x += Math.sin(b) * .6; z += Math.cos(b) * .6; }
    const m = this.sample(x, z); if (m[0] < -1 && m[3] > .52 && !this.rocks.some(r => Math.hypot(r[0] - x, r[1] - z) < r[2] * .9) && !this.lies.some(l => Math.hypot(l.x - x, l.z - z) < 2)) this.lies.push({ x, z, q: clamp(q * (.75 + this.R() * .5), .3, 2), sulk: 0 }); }
  d2(i, x, z) { const c = this.C[i]; return (c[0] - x) ** 2 + (c[1] - z) ** 2; }
  curve(s) { const i = clamp(Math.round(s), 5, LEN - 5); return (this.C[i + 5][2] - this.C[i - 5][2]) / -10; }
  at(s) { let i = 0; while (i < REACHES.length - 1 && s >= REACHES[i + 1][1]) i++; const A = REACHES[i], B = REACHES[Math.min(i + 1, REACHES.length - 1)], t = B === A ? 0 : sm(B[1] - 22, B[1] + 6, s); return A.map((v, k) => typeof v === 'number' && k > 1 ? mix(v, B[k], t) : v); }
  reach(s) { let i = 0; while (i < REACHES.length - 1 && s >= REACHES[i + 1][1]) i++; return i; }
  half(s, side, r) { const e = s > LEN - 46 ? Math.sqrt(clamp(1 - ((s - LEN + 46) / 50) ** 2 * .35, .1, 1)) : 1; return r[2] * e * (1 + (this.n1(s * .06 + side * 17 + 60) - .5) * .42) + (this.n1(s * .31 + side * 31 + 60) - .5) * 1.5; }
  idx(x, z) { return clamp(Math.floor((z - this.z0) / CELL), 0, this.h - 1) * this.w + clamp(Math.floor((x - this.x0) / CELL), 0, this.w - 1); }
  s(x, z) { return this.S[this.idx(x, z)]; }
  sample(x, z) { // [distance to bank (+ on land), flow x, flow z, depth]
    const u = clamp((x - this.x0) / CELL - .5, 0, this.w - 1.01), v = clamp((z - this.z0) / CELL - .5, 0, this.h - 1.01), i = u | 0, j = v | 0, f = u - i, g = v - j, a = (j * this.w + i) * 4, M = this.map, o = [0, 0, 0, 0];
    for (let k = 0; k < 4; k++) o[k] = (M[a + k] * (1 - f) + M[a + 4 + k] * f) * (1 - g) + (M[a + this.w * 4 + k] * (1 - f) + M[a + this.w * 4 + 4 + k] * f) * g; return o;
  }
}
