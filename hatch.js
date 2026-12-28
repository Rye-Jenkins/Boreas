// What lives under the stones, and what's in the box. cell = column,row in img/flies.webp (4 x 5)
export const INSECTS = {
  olive: { name: 'Blue-winged olive nymph', size: 18, cell: [0, 0], look: 'Small and olive. Three tails, gills along the sides, darts when touched.', adult: [.58, .62, .52] },
  drake: { name: 'Slate drake nymph', size: 12, cell: [1, 0], look: 'Dark brown with a pale stripe down the back. Swims like a minnow.', adult: [.34, .30, .34] },
  stone: { name: 'Golden stonefly nymph', size: 8, cell: [2, 0], look: 'Big, flat and amber. Two tails. It clings, so the water here is fast and clean.', adult: [.86, .66, .26] },
  caddis: { name: 'Green rock worm', size: 14, cell: [3, 0], look: 'A bright green caddis larva with no case. Brown head, six short legs.', adult: [.62, .52, .38] },
  october: { name: 'October caddis', size: 10, cell: [0, 1], look: 'Pumpkin orange, living in a tube it built from sand and gravel.', adult: [.88, .48, .16] },
  midge: { name: 'Midge larva', size: 22, cell: [1, 1], look: 'Tiny, thin and red, no legs to speak of. Slow water food.', adult: [.22, .20, .20] },
};
export const FLIES = {
  olive: { name: 'Blue-Winged Olive', size: 18, kind: 'dry', cell: [2, 1], m: { olive: 1, midge: .45 }, note: 'Small grey mayfly on the surface.' },
  drake: { name: 'Slate Drake', size: 12, kind: 'dry', cell: [3, 1], m: { drake: 1, october: .2, olive: .15 }, note: 'Big dark mayfly, best toward evening.' },
  october: { name: 'October Caddis', size: 10, kind: 'dry', cell: [0, 2], m: { october: 1, stone: .4, caddis: .25 }, note: 'Fluttery and orange. Hard to miss.' },
  midge: { name: 'Griffith’s Gnat', size: 22, kind: 'dry', cell: [1, 2], m: { midge: 1, olive: .35 }, note: 'A speck, for flat slow water.' },
  wulff: { name: 'Ausable Wulff', size: 12, kind: 'dry', cell: [2, 2], any: .42, m: { drake: .5 }, note: 'Copies nothing exactly. Takes a few trout anywhere.' },
  ptail: { name: 'Pheasant Tail', size: 18, kind: 'nymph', cell: [3, 2], m: { olive: 1, drake: .4, midge: .3 }, note: 'Slim and brown, like a small mayfly nymph.' },
  stone: { name: 'Golden Stone', size: 8, kind: 'nymph', cell: [0, 3], m: { stone: 1, october: .3 }, note: 'Heavy. For fast, rocky water.' },
  caddis: { name: 'Green Rock Worm', size: 14, kind: 'nymph', cell: [1, 3], m: { caddis: 1 }, note: 'Bright green caddis larva.' },
  belle: { name: 'Parmachene Belle', size: 10, kind: 'wet', cell: [2, 3], any: .45, m: {}, note: 'An old Maine brook trout fly. Bright, and good anywhere.' },
  partridge: { name: 'Partridge & Orange', size: 12, kind: 'wet', cell: [3, 3], m: { october: 1, caddis: .9, stone: .35 }, note: 'A caddis swimming up to hatch.' },
  leadwing: { name: 'Leadwing Coachman', size: 12, kind: 'wet', cell: [0, 4], m: { drake: 1, olive: .6 }, note: 'Swims like a slate drake nymph.' },
  dace: { name: 'Black-Nosed Dace', size: 8, kind: 'streamer', cell: [1, 4], hour: { noon: 1, morning: .6, evening: .5 }, note: 'A natural minnow, for clear water and bright sun.' },
  finn: { name: 'Mickey Finn', size: 8, kind: 'streamer', cell: [2, 4], hour: { morning: 1, evening: .6, noon: .5 }, note: 'Loud red and yellow, for mist and grey light.' },
  bugger: { name: 'Woolly Bugger', size: 6, kind: 'streamer', cell: [3, 4], hour: { evening: 1, morning: .6, noon: .55 }, note: 'Big and dark, for low light and deep pools.' },
};
const HOUR = { morning: { olive: 1.4, stone: 1.1 }, noon: { midge: 1.3, caddis: 1.25, stone: 1.2 }, evening: { october: 1.4, drake: 1.4, midge: .8 } };
export function hatch(reach, light) { const out = {}; for (const [k, v] of Object.entries(reach[7])) out[k] = v * (HOUR[light]?.[k] ?? 1); return out; }
export function match(fly, h, light) { const F = FLIES[fly]; if (F.hour) return F.hour[light] ?? .6; const top = Math.max(...Object.values(h)); let m = F.any || .06; for (const [k, v] of Object.entries(h)) m = Math.max(m, (F.m[k] || 0) * Math.pow(v / top, .7)); return m; }
export const under = (h, n) => { const K = Object.entries(h), T = K.reduce((a, [, v]) => a + v, 0); return Array.from({ length: n }, (_, i) => { if (i === 0) return K.sort((a, b) => b[1] - a[1])[0][0]; let r = Math.random() * T; for (const [k, v] of K) if ((r -= v) < 0) return k; return K[0][0]; }); };
