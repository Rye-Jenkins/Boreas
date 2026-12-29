import { River } from './river.js';
import { Sim } from './sim.js';
import { Sound } from './sound.js';
import { Strokes, PhoneRod, Hand, Flick, reel } from './rod.js';
import { QR } from './qr.js';
import { openRoom, qr } from './link.js?v=2';
import { World, REACHES, LEN } from './world.js';
import { INSECTS, FLIES } from './hatch.js';
import { METHODS } from './methods.js';
const $ = id => document.getElementById(id), show = (id, on = true) => { $(id).hidden = !on; }, store = { get(k, s = localStorage) { try { return s.getItem(k); } catch { return null; } }, set(k, v, s = localStorage) { try { s.setItem(k, v); } catch { } } };
const phone = matchMedia('(pointer:coarse)').matches && Math.min(innerWidth, innerHeight) < 620;
const snd = new Sound(); let river, sim, playing = false, paired = false, room = null, perms = null, motionState = null, light = store.get('light') || 'evening'; if (!['morning', 'noon', 'evening'].includes(light)) light = 'evening';
const basket = (() => { try { return JSON.parse(store.get('trout') || '[]').map(c => typeof c === 'number' ? { in: c } : c).filter(c => c && c.in > 0); } catch { return []; } })();
const ACTS = { mend: ['Mend', 'M'], stone: ['Turn over the stone', 'E'], board: ['Get in the canoe', 'C'], ashore: ['Step ashore', 'C'], anchor: ['Drop the anchor', 'E'], weigh: ['Lift the anchor', 'E'] }, AK = Object.keys(ACTS).concat('box', 'map', 'close', 'ring', 'hand'), FK = Object.keys(FLIES);

// ---------- words in the margin
let sayT = 0, quietT = 0;
// the same advice, in the words of whatever is in your hand
const TAP = () => phone || paired ? 'Tap' : 'Click';
const WORDS = [[/There! Lift!/, () => `There! ${TAP()}!`], [/Tug! Lift into it\./, () => `Tug! ${TAP()}!`], [/stopped\. Lift!/, () => `stopped. ${TAP()}!`], [/It hit! Strip or lift!/, () => `It hit! ${TAP()}!`], [/Mend: flick the rod tip (left|right), upstream\./, (m, d) => phone || paired ? `Mend: swipe ${d}, upstream.` : `Mend: flick the mouse ${d}, upstream.`],
  [/Fish on! Rod up\. Let it run, and wind when it tires\./, () => 'Fish on! Hold to wind it in. Let go when it runs.'], [/Wind it in\.$/, () => 'Hold to wind it in.'], [/Too tight\. Stop winding and let it run\./, () => 'Too tight! Let go and let it run.'], [/Dip the rod to it\./, () => 'Let go a moment.'], [/Rod up!$/, () => 'Hold to wind.'],
  [/^Strip it: short pulls/, () => phone || paired ? 'Pull line in: short pulls' : 'Right-click to strip: short pulls'], [/Let it sink a moment, then strip\./, () => phone || paired ? 'Let it sink a moment, then pull line in.' : 'Let it sink a moment, then right-click to strip.'], [/Follow it round with the rod tip\./, () => phone || paired ? 'Let it come round.' : 'Follow it with the mouse.'], [/Follow the fly: turn the rod (left|right) with it\./, () => phone || paired ? 'Slide your finger along with the fly.' : 'Keep the mouse on the fly.'], [/Tip up, line tight, follow the fly\./, () => 'Stay right on the fly as it drifts.'], [/Tip up, follow it down\./, () => 'Follow it down.'],
  [/Let it fall, or false cast to reach farther\./, () => 'Hold longer to reach farther.'], [/Lift and cast again/, () => `${TAP()} to cast again`], [/Lift the moment you see the rise/, () => `${TAP()} the moment you see the rise`], [/Lift as soon as you feel the tug/, () => `${TAP()} as soon as you feel the tug`], [/Lift the instant the sighter stops/, () => `${TAP()} the instant the sighter stops`], [/Strip hard or lift when it hits/, () => `${TAP()} when it hits`], [/A mend upstream slows it down\./, () => phone || paired ? 'Swipe upstream to slow it.' : 'Flick the mouse upstream to slow it.'],
  [/, lift\.$/, () => `, ${TAP().toLowerCase()}.`], [/Lift when a trout takes it\./, () => `${TAP()} when a trout takes it.`], [/tip up, and follow it down\./, () => 'then follow it down.'], [/keep the rod tip up and follow it down/, () => phone || paired ? 'and follow it down with your finger' : 'and follow it down with the mouse']];
const byHand = () => sim?.auto, plain = t => { if (byHand()) for (const [a, b] of WORDS) t = t.replace(a, b); return t; };
function say(t, quiet = 0) { t = plain(t); const now = performance.now(); if (quiet && now < quietT) return; if (!quiet) quietT = now + 2200; $('say').textContent = t; $('say').className = quiet ? 'quiet' : ''; $('say').style.opacity = 1; sayT = now + 6500; tell({ m: t }); }
const tally = () => { $('tally').textContent = basket.length ? `${basket.length} trout, best ${inch(Math.max(...basket.map(c => c.in)))}` : ''; };
const inch = v => { const w = Math.floor(v), f = { 0: '', .25: '¼', .5: '½', .75: '¾' }[v - w] ?? ''; return `${w}${f} in.`; };

// ---------- phone <-> river, through the room everyone's open pages share
let out = {}, evs = [], seq = 0, buzzN = 0;
function tell(p) { if (room) { Object.assign(out, p); room.presence(p).catch(() => { }); } }
const buzz = k => { evs = [...evs, [++buzzN, k]].slice(-4); tell({ b: evs }); };
const mine = r => room ? room.peers().filter(p => p.isMe && !p.sameTab && p.presence?.r === r).sort((a, b) => b.updatedAt - a.updatedAt)[0] : null;

async function connect(role, onPeer) {
  try { room = await openRoom(role); } catch { room = null; } if (!room) return false;
  tell({ r: role }); room.onPeers(onPeer, () => { room = null; }); return true;
}
let lastE = null, lastW = null, rodPeer = null;
function hearRod() { // big screen side
  const p = mine('rod'); if (!p) { if (paired && performance.now() - (hearRod.t || 0) > 4000) { paired = false; actKey = ''; $('stick').hidden = false; hand.off = 0; hand.release(); sim.auto = true; sim?.go(0, 0); if (playing) say('The phone has gone quiet. The mouse works meanwhile.'); } return; } hearRod.t = performance.now(); const q = p.presence;
  if (rodPeer !== p.peer) { rodPeer = p.peer; lastE = (q.e || []).at(-1)?.[0] ?? 0; lastW = q.w || 0; }
  if (!paired && q.live) { paired = true; tapRod = false; hand.off = 1; hand.release(); sim.auto = false; actKey = ''; $('crank').hidden = $('pullB').hidden = $('stick').hidden = true; if (!playing && !$('pair').hidden) { show('pair', false); start(); } else if (playing) say('Your phone is the rod.'); }
  if (!playing || !q.live) return; if (!!q.tp !== tapRod) { tapRod = !!q.tp; hand.off = tapRod ? 0 : 1; hand.release(); sim.auto = tapRod; actKey = ''; } if (tapRod) { if (Number.isFinite(q.ax)) hand.x = Math.max(0, Math.min(1, q.ax)); } else if (Number.isFinite(q.p) && Number.isFinite(q.y)) sim.pose(q.p, q.y);
  if (Array.isArray(q.mv)) sim.go(+q.mv[0], +q.mv[1]);
  if (Number.isFinite(q.w)) { const d = q.w - lastW; lastW = q.w; if (d > 0 && d < 3) sim.reel(d); }
  for (const e of Array.isArray(q.e) ? q.e : []) { if (!(e[0] > lastE)) continue; lastE = e[0]; const a = +e[2] || 0, b = +e[3] || 0; if (e[1] === 'm' && tapRod) { if (hand.mends) sim.mend(a < 0 ? -1 : 1, b); } else if (e[1] === 'd') hand.press(); else if (e[1] === 'u') hand.release(); else if (e[1] === 's') { if (a > 0 && a < 2) sim.strip(a); } else if (e[1] === 'a') act(AK[a]); else if (e[1] === 'y') { if (FK[a]) tieOn(FK[a]); } else if (e[1] === 'l') sim.lift(a); else if (e[1] === 'b') sim.back(a); else if (e[1] === 'f') sim.fwd(a, b); else if (e[1] === 'm') sim.mend(a < 0 ? -1 : 1, b); else if (e[1] === 'g') letGo(); }
}

// ---------- the river
let world, placeT, savT = 0;
function restore() { try { const p = JSON.parse(store.get('pos')); if (p && Number.isFinite(p.x + p.z + p.H + p.bx + p.bz) && world.sample(p.x, p.z)[0] < 13 && world.sample(p.bx, p.bz)[0] < 0) { Object.assign(sim, { x: p.x, z: p.z, H: p.H }); Object.assign(sim.boat, { x: p.bx, z: p.bz, h: p.bh || 0, aboard: !!p.a, anchor: true }); if (FLIES[p.f]) sim.tied = p.f; sim.ri = undefined; sim.here(0); sim.eye = sim.boat.aboard ? .98 : 1.6; } } catch { } }
function save() { const B = sim.boat; store.set('pos', JSON.stringify({ x: sim.x, z: sim.z, H: sim.H, bx: B.x, bz: B.z, bh: B.h, a: B.aboard, f: sim.tied })); }
const boatCard = () => sim.boat.aboard ? null : [{ n: 'canoe', x: sim.boat.x, z: sim.boat.z, h: .86, wide: 4.5, y: -.08, d: 1, w: 0, f: false }];
let hand = { off: 0, release() { } }, tapRod = false, crank;
async function openRiver() {
  try { river = new River($('river')); } catch (e) { $('load').textContent = 'This browser can’t draw the river. It needs WebGL 2, which current Safari, Chrome, Edge and Firefox have.'; console.error(e); return; }
  river.pitch = .115; if (innerWidth < 640) river.margin = [10, 10, 10, 62];
  world = new World(); river.setWorld(world); sim = new Sim(river, world, say, snd); sim.setLight(light); restore(); sim.on = (k, v) => {
    if (k === 'reach') { $('place').textContent = v; $('place').style.opacity = playing ? 1 : 0; clearTimeout(placeT); placeT = setTimeout(() => { $('place').style.opacity = 0; }, 3800); return; }
    if (k === 'tension') { $('tight').hidden = false; $('tight').querySelector('i').style.width = Math.min(100, v * 78) + '%'; $('tight').classList.toggle('hot', v > .95); if (performance.now() - (tell.t || 0) > 120) { tell.t = performance.now(); tell({ t: Math.round(v * 100) / 100 }); } return; }
    if (['landed', 'lost', 'snap'].includes(k)) { $('tight').hidden = true; tell({ t: 0 }); }
    if (k === 'landed') landed(v); buzz(k);
  };
  try { await river.light(light); } catch (e) { $('load').textContent = 'The painting didn’t load. Check your connection and reload.'; console.error(e); return; }
  hand = new Hand(sim, dt => crank.spin(-dt * 8)); sim.auto = true; const cv = $('river'), at = e => { const r = cv.getBoundingClientRect(); hand.x = (e.clientX - r.left) / r.width; };
  let pend = 0; const fl = new Flick((d, p) => { if (!playing || paired || modal() || !hand.mends) return; clearTimeout(pend); pend = 0; sim.mend(d, p); });
  cv.addEventListener('pointermove', e => { if (!playing || paired) return; at(e); if (hand.down) return; const all = e.getCoalescedEvents?.() || []; fl.span(cv.clientWidth); for (const c of all.length ? all : [e]) fl.move(c.clientX, c.clientY, cv.clientWidth, c.timeStamp / 1000); }); cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('pointerdown', e => { if (!playing || paired) return; at(e); if (e.pointerType === 'mouse' && e.button === 2) { hand.second(); return; } if (e.button) return; try { cv.setPointerCapture(e.pointerId); } catch { }
    if (e.pointerType !== 'mouse' && hand.mends) { clearTimeout(pend); const tap = () => { if (fl.busy) { pend = setTimeout(tap, 40); return; } pend = 0; hand.press(); }; pend = setTimeout(tap, 140); return; } hand.press(); }); // on glass, wait a beat to tell a tap from a swipe
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(n, e => { if (paired || e.button === 2) return; if (pend) fl.end(1); if (pend && n === 'pointerup') { clearTimeout(pend); pend = 0; hand.press(); } hand.release(); });
  puller($('pullB'), m => playing && sim.strip(m)); setHand(store.get('hand') === '-1' ? -1 : 1); $('hands').onclick = () => setHand(-sim.hand); setRing(store.get('ring') !== '0'); $('bRing').onclick = () => { act('ring'); $('bRing').blur(); };
  crank = reel($('crank'), $('crank').firstElementChild, m => playing && sim.reel(m));
  stick($('stick'), $('stick').querySelector('.nub'), (f, t) => { if (playing && !paired) sim.go(f, t); });
  $('load').style.opacity = 0; requestAnimationFrame(frame);
}
let distS = '', last = 0, slow = 0, fast = 0, yaw = -.06;
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; const dt = Math.min(.05, Math.max(.001, raw));
  if (river.fade < 1) river.fade = Math.min(1, river.fade + dt / 2.6);
  let base = sim.boat.aboard ? -.105 : -.055, zoom = 1; const F = playing && sim.mode === 'fight' ? sim.fish : null;
  if (F) { // lean in and watch the fish
    const d = Math.hypot(F.x - sim.x, F.z - sim.z); zoom = Math.max(1.12, Math.min(1.55, 1.12 + (d - 4) * .055)) + (F.jump ? .08 : 0); base = Math.max(-.30, Math.min(.03, Math.atan2(Math.max(0, F.y) * .55 - sim.eye, d) + .125));
  }
  river.zoom = (river.zoom || 1) + (zoom - (river.zoom || 1)) * Math.min(1, dt * (F ? 1.5 : 2.2));
  if (playing) { hearRod(); river.pitch += (base + Math.sin(now / 3900) * .002 - river.pitch) * Math.min(1, dt * 1.6); keys(dt); if (hand.update && !modal()) hand.update(dt, aimAt()); const n = Math.ceil(dt / .0125); if (!modal()) for (let i = 0; i < n; i++) sim.step(dt / n); acts(); if (now - savT > 4000) { savT = now; save(); } }
  else { river.ex = sim.x; river.ez = sim.z; river.ey = sim.eye; river.yaw = sim.H + Math.sin(now / 14000) * .10; river.pitch += (.105 - river.pitch) * Math.min(1, dt * 1.2); }
  river.render(dt, playing ? r => sim.draw(r, light) : null, boatCard(), playing ? r => sim.drawUnder(r) : null);
  { const m = sim.mode, f = m === 'air' ? sim.feet() + ' ft' : m === 'settle' || m === 'water' ? Math.round(Math.hypot(sim.fly()[0] - sim.x, sim.fly()[2] - sim.z) * 3.28) + ' ft' : ''; if (f !== distS) { distS = f; $('dist').textContent = f; } }
  if ($('say').style.opacity !== '0' && now > sayT && sayT) $('say').style.opacity = 0;
  // hold the frame rate by painting on a smaller sheet if the machine is struggling
  if (raw < .2) { if (raw > .027) { slow++; fast = 0; } else { fast++; if (fast > 30) slow = Math.max(0, slow - 1); } if (slow > 40 && river.scale > .4) { river.scale *= .85; slow = 0; } }
}
const held = {};
// the rod points where the pointer is, wherever you happen to be looking
const aimAt = () => Math.atan((hand.x * 2 - 1) * river.asp / river.f) + river.yaw - sim.H;
const modal = () => !$('box').hidden || !$('chart').hidden;
function keys(dt) {
  const f = (held.w || held.arrowup ? 1 : 0) - (held.s || held.arrowdown ? 1 : 0), t = (held.d || held.arrowright ? 1 : 0) - (held.a || held.arrowleft ? 1 : 0); if (f || t) { sim.go(f, t); held.go = 1; } else if (held.go) { held.go = 0; sim.go(0, 0); }
  if (held.r && (sim.kind() !== 'streamer' || sim.mode === 'fight' || sim.mode === 'carry')) { sim.reel(.75 * dt); crank.spin(-dt * 7); }
}
addEventListener('keydown', e => {
  if (!playing || e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key.toLowerCase(); if (k === 'escape') { closeBox(); closeMap(); return; } if (modal() || catchOpen || (e.target.closest?.('button') && (k === ' ' || k === 'enter'))) return;
  if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'r', ' '].includes(k)) { held[k] = 1; if (k === ' ' && !e.repeat && !paired) hand.press(); e.preventDefault(); } if (e.repeat) return;
  if (k === 'm') sim.mend(sim.up(), 1); if (k === 'f') act('box'); if (k === 'n') act('map'); if (k === 'g') act('ring'); if (k === 'h') { setHand(-sim.hand); say(sim.hand < 0 ? 'Rod in your left hand.' : 'Rod in your right hand.'); } if (k === 'r' && sim.kind() === 'streamer') sim.strip(.45); if (k === 'e' || k === 'c') { const q = sim.can().find(c => ACTS[c][1].toLowerCase() === k); if (q) act(q); }
});
addEventListener('keyup', e => { const k = e.key.toLowerCase(); held[k] = 0; if (k === ' ' && !paired) hand.release(); }); addEventListener('blur', () => { for (const k in held) if (k !== 'go') held[k] = 0; if (!paired) hand.release(); });
// a thumb stick: up is forward, sideways turns you
function stick(el, nub, out) {
  let o = null; const end = () => { o = null; el.classList.remove('on'); nub.style.transform = ''; out(0, 0); }, mv = e => { const m = Math.min(70, el.clientWidth * .36), dx = Math.max(-m, Math.min(m, e.clientX - o[0])), dy = Math.max(-m, Math.min(m, e.clientY - o[1])); nub.style.transform = `translate(${dx}px,${dy}px)`; const dz = v => Math.abs(v) < .16 ? 0 : v; out(-dz(dy / m), dz(dx / m)); };
  el.addEventListener('pointerdown', e => { if (el.dataset.off) return; const r = el.getBoundingClientRect(); o = [r.left + r.width / 2, r.top + r.height / 2]; if (el.id === 'pad') { o = [e.clientX, e.clientY]; nub.style.left = e.clientX - r.left + 'px'; nub.style.top = e.clientY - r.top + 'px'; } el.classList.add('on'); try { el.setPointerCapture(e.pointerId); } catch { } mv(e); e.preventDefault(); });
  el.addEventListener('pointermove', e => { if (o) mv(e); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, () => { if (o) end(); });
}
// pull line in by hand: each downward drag is a strip
function puller(el, out) {
  let y = null, off = 0; el.addEventListener('pointerdown', e => { y = e.clientY; try { el.setPointerCapture(e.pointerId); } catch { } e.preventDefault(); e.stopPropagation(); });
  el.addEventListener('pointermove', e => { if (y === null) return; const d = e.clientY - y; y = e.clientY; if (d <= 0) return; off = (off + d) % 52; el.style.setProperty('--d', off + 'px'); out(d / el.clientHeight * .95); }); for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { y = null; });
}
function setHand(h) { sim.hand = h; store.set('hand', h); document.body.classList.toggle('lefty', h < 0); $('hands').textContent = h < 0 ? 'Left-handed' : 'Right-handed'; $('hands').setAttribute('aria-label', `Rod in the ${h < 0 ? 'left' : 'right'} hand. Press to switch.`); }
function setRing(on) { sim.ring = on; store.set('ring', on ? '1' : '0'); $('bRing').textContent = on ? 'Hide ring' : 'Show ring'; actKey = ''; }
// ---------- what's within reach
let actKey = '';
function acts() {
  const kd = sim.kind(), pulling = kd === 'streamer' && sim.mode !== 'fight' && sim.mode !== 'landed', busy = sim.take || sim.mode === 'air' || sim.mode === 'settle', c = busy ? [] : sim.can(), k0 = !busy && sim.auto && sim.mode === 'water' && (phone || paired) && (kd === 'dry' || kd === 'wet') ? c.unshift('mend') : 0, mn = hand.mends ? 1 : 0, k = c.join() + sim.boat.anchor + kd + pulling + paired + sim.ring + sim.hand + mn; if (k === actKey) return; actKey = k; $('acts').replaceChildren(...c.map(a => { const b = document.createElement('button'); b.className = 'act'; b.textContent = ACTS[a][0]; const d = document.createElement('kbd'); d.textContent = ACTS[a][1]; if (!paired) b.append(d); b.onclick = () => { act(a); b.blur(); }; return b; })); $('stick').firstElementChild.textContent = sim.boat.aboard ? 'Paddle' : 'Walk'; $('pullB').hidden = paired || !pulling; $('crank').hidden = paired || pulling; tell({ a: c.map(q => AK.indexOf(q)), bt: sim.boat.aboard ? 1 : 0, kd, pl: pulling ? 1 : 0, rg: sim.ring ? 1 : 0, hd: sim.hand, mn, fy: sim.tied });
}
function act(k) {
  if (!playing || catchOpen) return; if (k === 'close') { closeBox(); closeMap(); return; } if (k === 'ring') { setRing(!sim.ring); return; } if (k === 'hand') { setHand(-sim.hand); actKey = ''; return; } if (modal()) return;
  if (k === 'box') { if (sim.mode !== 'fight') openBox(null, sim.tied, tieOn); } else if (k === 'map') openMap(); else if (k === 'mend') sim.mend(sim.up(), 1); else if (ACTS[k]) { const r = sim.act(k); actKey = ''; save(); if (Array.isArray(r)) setTimeout(() => openBox(r, sim.tied, tieOn), 420); }
}
function tieOn(k) { closeBox(); sim.tie(k); save(); }
// ---------- the stone and the box
const cell = (el, c) => { el.style.backgroundPosition = `${c[0] / 3 * 100}% ${c[1] / 4 * 100}%`; return el; }, sprite = c => cell(Object.assign(document.createElement('i'), { className: 'fly' }), c);
let boxPick = null, boxDone = null, lastBugs = null;
function openBox(bugs, tied, done, quiet) {
  boxDone = done; boxPick = tied; if (bugs) lastBugs = bugs; const B = bugs || lastBugs; $('bh').textContent = bugs ? 'Under the stone' : 'What you last found'; $('rockwrap').replaceChildren(); const spots = [[.30, .30], [.58, .50], [.34, .62], [.64, .22], [.12, .46]];
  const tell1 = k => { const i = INSECTS[k], t = $('bugtext'); t.replaceChildren(Object.assign(document.createElement('b'), { textContent: `${i.name}, about size ${i.size}` }), i.look); };
  if (B) { B.slice(0, 5).forEach((k, n) => { const e = sprite(INSECTS[k].cell), w = 19 + (24 - INSECTS[k].size) * 1.15; e.style.cssText += `;width:${w}%;left:${spots[n][0] * 100}%;top:${spots[n][1] * 100}%;--r:${(n * 97) % 360 - 180}deg;animation-delay:${-n * .9}s`; e.onclick = () => { [...$('rockwrap').children].forEach(x => x.classList.toggle('on', x === e)); tell1(k); }; $('rockwrap').append(e); }); $('rockwrap').firstChild.classList.add('on'); tell1(B[0]); }
  else $('bugtext').textContent = 'Nothing yet. Wade the shallows and turn over a stone to see what the trout are eating here.';
  let kind = FLIES[boxPick].kind;
  const pickFly = k => { boxPick = k; [...$('tin').children].forEach(x => x.setAttribute('aria-pressed', x.dataset.k === k)); $('note').textContent = FLIES[k].note; $('tie').textContent = k === tied ? `Keep the ${FLIES[tied].name}` : `Tie on the ${FLIES[k].name}`; };
  const fill = kd => { kind = kd; $('howto').textContent = plain(METHODS[kd].how); [...$('kinds').children].forEach(x => x.setAttribute('aria-selected', x.dataset.k === kd)); const F = FK.filter(k => FLIES[k].kind === kd); $('tin').replaceChildren(...F.map(k => { const f = FLIES[k], b = document.createElement('button'), s = document.createElement('span'); s.textContent = `${f.name}, ${f.size}`; b.dataset.k = k; b.append(sprite(f.cell), s); b.onclick = () => pickFly(k); return b; })); pickFly(F.includes(tied) ? tied : F.includes(boxPick) ? boxPick : F[0]); };
  $('kinds').replaceChildren(...Object.keys(METHODS).map(k => { const b = document.createElement('button'); b.textContent = METHODS[k].tab; b.dataset.k = k; b.setAttribute('role', 'tab'); b.onclick = () => fill(k); return b; })); fill(kind); show('box');
  if (!quiet) { snd.click(.05, 0); tell({ bx: [Date.now(), B, tied] }); }
}
function closeBox() { if ($('box').hidden) return; show('box', false); if (sim) tell({ bx: null }); }
$('tie').onclick = () => boxDone?.(boxPick); $('boxBack').onclick = () => { closeBox(); if (!sim) rodSend('a', AK.indexOf('close')); }; let rodSend = () => { };
// ---------- the map
function openMap() { show('chart'); $('bring').hidden = sim.boat.aboard; drawMap(); } function closeMap() { if (!$('chart').hidden) show('chart', false); }
$('chartBack').onclick = closeMap; $('bring').onclick = () => { sim.bringBoat(); actKey = ''; closeMap(); };
function drawMap() {
  const c = $('ink').getContext('2d'), W = 2400, H = 750; c.clearRect(0, 0, W, H); const K = 2.92, zs = world.C.map(p => p[1]), xs = world.C.map(p => p[0]), mz = (Math.min(...zs) + Math.max(...zs) + 30) / 2, mx = (Math.min(...xs) + Math.max(...xs)) / 2, P = (x, z) => [W / 2 + (z - mz) * K, H / 2 - (x - mx) * K * -1];
  const side = sd => { const o = []; for (let s = 0; s <= LEN - 1; s += 3) o.push(P(...world.place(s, sd, 0))); return o; }, end = [], [ex, ez, eh] = world.C[LEN]; for (let a = -1.45; a <= 1.46; a += .12) { let r = 4; while (r < 60 && world.sample(ex + Math.sin(eh + a) * r, ez + Math.cos(eh + a) * r)[0] < 0) r += .7; end.push(P(ex + Math.sin(eh + a) * r, ez + Math.cos(eh + a) * r)); } const A = side(-1).concat(end), B = side(1), ink = '#2b231c';
  c.beginPath(); [...A, ...B.reverse()].forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.closePath(); c.fillStyle = 'rgba(74,120,150,.30)'; c.fill(); c.lineWidth = 3; c.strokeStyle = 'rgba(43,35,28,.8)'; c.lineJoin = 'round'; c.stroke();
  c.strokeStyle = 'rgba(43,35,28,.5)'; c.lineWidth = 1.6; for (const t of world.sprites) if (t.n[0] === 's' && t.n[1] === 'p' && (t.x * 7 + t.z * 3 | 0) % 2 === 0) { const [x, y] = P(t.x, t.z); c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 15); c.moveTo(x - 5, y - 3); c.lineTo(x, y - 9); c.lineTo(x + 5, y - 3); c.stroke(); }
  c.fillStyle = 'rgba(43,35,28,.7)'; for (const r of world.rocks) { const [x, y] = P(r[0], r[1]); c.beginPath(); c.ellipse(x, y, 2.4 + r[2] * 1.4, 2 + r[2], 0, 0, 7); c.fill(); }
  c.font = 'italic 31px "Sorts Mill Goudy",Georgia,serif'; c.textAlign = 'center'; c.fillStyle = ink; REACHES.forEach((r, i) => { const s = i === REACHES.length - 1 ? LEN - 40 : (r[1] + REACHES[i + 1][1]) / 2, up = i % 2 ? -1 : 1, q = P(...world.place(s, up > 0 ? 1 : -1, 0)), o = P(...world.place(s, up > 0 ? 1 : -1, 26)); if (i === REACHES.length - 1) { const m = P(...world.C[LEN - 45]); c.fillText(r[0], m[0], m[1] + 10); } else c.fillText(r[0], (q[0] + o[0]) / 2, o[1] + (o[1] > q[1] ? 34 : -14)); });
  for (const t of basket) if (Number.isFinite(t.x)) { const [x, y] = P(t.x, t.z); c.fillStyle = '#a8321c'; c.beginPath(); c.arc(x, y, 4 + t.in * .35, 0, 7); c.fill(); }
  const bt = P(sim.boat.x, sim.boat.z); c.fillStyle = '#3f78a8'; c.beginPath(); c.ellipse(bt[0], bt[1], 15, 5.5, -(sim.boat.h), 0, 7); c.fill(); c.strokeStyle = ink; c.lineWidth = 2; c.stroke();
  const [x, y] = P(sim.x, sim.z); c.save(); c.translate(x, y); c.rotate(sim.H); c.fillStyle = ink; c.beginPath(); c.moveTo(19, 0); c.lineTo(-10, -10); c.lineTo(-5, 0); c.lineTo(-10, 10); c.closePath(); c.fill(); c.restore(); c.fillStyle = ink; c.textAlign = 'left'; c.font = 'italic 25px "Sorts Mill Goudy",Georgia,serif'; c.font = 'italic 34px "Sorts Mill Goudy",Georgia,serif'; c.lineWidth = 7; c.strokeStyle = '#f7f1e3'; c.strokeText('You', x + 18, y - 18); c.fillText('You', x + 18, y - 18); c.font = 'italic 27px "Sorts Mill Goudy",Georgia,serif'; c.fillStyle = '#6a5d4e'; c.fillText('Downstream', W - 400, H - 26); c.beginPath(); c.moveTo(W - 265, H - 34); c.lineTo(W - 170, H - 34); c.lineTo(W - 182, H - 42); c.moveTo(W - 170, H - 34); c.lineTo(W - 182, H - 26); c.strokeStyle = '#6a5d4e'; c.stroke(); if (basket.some(t => t.x)) { c.fillStyle = '#a8321c'; c.beginPath(); c.arc(40, H - 34, 8, 0, 7); c.fill(); c.fillStyle = '#6a5d4e'; c.fillText('Trout you’ve landed', 60, H - 26); }
}
addEventListener('pagehide', () => { if (playing) save(); });
addEventListener('wheel', e => { if (playing && !paired) { if (sim.kind() === 'streamer' && sim.mode === 'water') { sim.strip(Math.min(.3, Math.abs(e.deltaY) * .0026)); return; } const d = Math.min(.12, Math.abs(e.deltaY) * .0011); sim.reel(d); crank.spin(-d * 12); } }, { passive: true });

function start() {
  show('title', false); show('share', false); show('play'); playing = true; snd.light = light; snd.start(); tally(); actKey = ''; tell({ s: 'play' }); sim.on('reach', REACHES[sim.ri][0]);
  say(paired ? 'Raise the rod back over your shoulder, pause, then bring it forward. Slide your thumb on the pad to walk.' : phone ? 'Tap the water to cast. Hold longer to reach farther.' : 'Click to cast, hold longer to reach farther. W A S D to walk.');
}
function stop() { closeBox(); closeMap(); save(); sim.go(0, 0); playing = false; show('play', false); show('title'); show('share'); tell({ s: 'title' }); }
let catchOpen = false;
function landed(c) {
  basket.push({ in: c.inches, x: Math.round(c.x), z: Math.round(c.z), at: c.reach, fly: c.fly }); store.set('trout', JSON.stringify(basket.slice(-400))); tally(); const best = c.inches >= Math.max(...basket.map(q => q.in)) && basket.length > 1;
  $('ch').textContent = `Brook trout, ${inch(c.inches)}`; const when = { morning: 'in the dawn mist', noon: 'at midday', evening: 'at last light' }[light];
  $('cp').textContent = `${c.reach}, ${when}, on ${/^[AEIOU]/.test(FLIES[c.fly].name) ? 'an' : 'a'} ${FLIES[c.fly].name}, after ${c.secs < 60 ? c.secs + ' seconds' : Math.floor(c.secs / 60) + ' min ' + (c.secs % 60) + ' s'} on the line.` + (best ? ' Your best yet.' : c.inches < 9 ? ' Small, wild and perfect.' : c.inches > 14 ? ' A real Adirondack trout.' : '');
  setTimeout(() => { show('caught'); catchOpen = true; if (!paired) $('letgo').focus({ preventScroll: true }); tell({ c: inch(c.inches) }); }, 700); say('In the net.', 1);
}
function letGo() { if (!catchOpen) return; catchOpen = false; show('caught', false); sim.release(); tell({ c: null }); say('It holds a moment in your hand, then it’s gone.'); }
$('bBox').onclick = () => act('box'); $('bMap').onclick = () => act('map');

// ---------- this phone as the rod
async function rodMode() {
  document.body.style.background = 'var(--paper)'; show('title', false); show('load', false); show('share', false); $('river').hidden = true; show('rod'); store.set('rod', '1', sessionStorage); if (!location.hash.startsWith('#rod')) location.hash = 'rod';
  let wound = 0, live = false, clickA = 0, e = [], n = 0, seen = null; const send = (k, a = 0, b = 0) => { e = [...e, [++n, k, +a.toFixed(2), +b.toFixed(3)]].slice(-6); tell({ e }); };
  const strokes = new Strokes({ pose: (p, y) => live && tell({ p: +p.toFixed(3), y: +y.toFixed(3) }), lift: w => send('l', w), back: w => send('b', w), fwd: (w, y) => send('f', w, y), mend: (d, a) => send('m', d, a) });
  let sA = 0, sT = 0; const flush = () => { if (sA > .02) { send('s', sA); sA = 0; } sT = 0; }; puller($('pullP'), m => { sA += m; if (!sT) sT = setTimeout(flush, 70); if (sA > .12) navigator.vibrate?.(6); });
  rodSend = send; let walk = true, acK = '', bxK = null; stick($('pad'), $('pad').querySelector('.nub'), (f, t) => { if (live && walk) tell({ mv: [+f.toFixed(2), +t.toFixed(2)] }); });
  let held = 0; const pr = new PhoneRod(strokes), msg = (t, ms = 0) => { const now = performance.now(); if (!ms && now < held) return; held = ms ? now + ms : 0; $('rmsg').textContent = t; };
  const rl = reel($('bigreel'), $('bigreel').firstElementChild, m => { wound += m; tell({ w: +wound.toFixed(3) }); snd.click(m, 0); clickA += m; if (clickA > .05) { clickA = 0; navigator.vibrate?.(8); } });
  const PAT = { tick: [7], strip: [10], chase: [20, 60, 20], jump: [35, 40, 35], take: [40, 30, 90], hook: [120, 40, 60, 40, 60], run: [25, 25, 25, 25, 25, 25, 25], landed: [30, 60, 30], snap: [200], refuse: [15], miss: [60], lost: [90] };
  let runT = 0, mapUp = false; const hear = () => {
    const w = mine('water'); if (!w) { if (room?.direct && room.code) msg({ offline: 'This phone can’t get online. Check its signal, then reload.', connecting: 'Connecting' }[room.state] || 'Can’t see your big screen yet. Keep Boreas open there. If its code has changed, scan it again.'); else if (live) msg('Looking for the river. Open Boreas on your big screen.'); return; } const q = w.presence;
    if (typeof q.m === 'string') msg(q.s === 'play' ? q.m : 'Connected. Start fishing on the big screen.'); else msg(live && q.s !== 'play' ? 'Connected. Start fishing on the big screen.' : 'Connected.');
    const L = (Array.isArray(q.b) ? q.b : []); if (seen === null) seen = L.at(-1)?.[0] ?? 0; for (const [i, k] of L) if (i > seen) { seen = i; navigator.vibrate?.(PAT[k] || 20); if (k === 'take') snd.gulp(.8); if (k === 'run' || k === 'hook') { runT = 1; let c = 0; const iv = setInterval(() => { snd.click(.05, 1); rl.spin(.5); if (++c > 26) clearInterval(iv); }, 45); } if (k === 'snap') snd.snap(); }
    $('pullP').hidden = !(live && q.pl); $('bigreel').hidden = !!(live && q.pl);
    const ak = JSON.stringify([q.a, q.s, !!q.c, live, q.rg, q.hd]); if (ak !== acK) { acK = ak; const L = live && q.s === 'play' && !q.c ? (Array.isArray(q.a) ? q.a : []).map(i => AK[i]).filter(k => ACTS[k]).concat('box', 'map', 'ring', 'hand') : []; $('racts').replaceChildren(...L.map(k => { const b = document.createElement('button'); b.className = 'act'; b.textContent = k === 'box' ? 'Fly box' : k === 'map' ? 'Map' : k === 'ring' ? (q.rg ? 'Hide ring' : 'Show ring') : k === 'hand' ? (q.hd < 0 ? 'Left hand' : 'Right hand') : ACTS[k][0]; b.onclick = () => { if (k === 'map') { mapUp = !mapUp; send('a', AK.indexOf(mapUp ? 'map' : 'close')); b.textContent = mapUp ? 'Fold the map' : 'Map'; } else send('a', AK.indexOf(k)); navigator.vibrate?.(12); }; return b; })); }
    if (walk && live) $('how').textContent = q.bt ? 'Paddle: hold here and slide your thumb.' : 'Walk: hold here and slide your thumb.';
    const bk = Array.isArray(q.bx) ? q.bx[0] : null; if (bk !== bxK) { bxK = bk; if (bk && FLIES[q.bx[2]]) openBox((Array.isArray(q.bx[1]) ? q.bx[1] : []).filter(k => INSECTS[k]).length ? q.bx[1].filter(k => INSECTS[k]) : null, q.bx[2], k => { show('box', false); send('y', FK.indexOf(k)); }, true); else show('box', false); }
    $('rgo').hidden = !q.c; $('centre').hidden = !live || !!q.c || !pr.live; if (q.c) $('rh').textContent = `Brook trout, ${q.c}`; else $('rh').textContent = live && FLIES[q.fy] ? FLIES[q.fy].name : 'The rod';
  };
  const go = () => { live = true; $('grip').hidden = true; tell({ live: 1 }); hear(); navigator.wakeLock?.request('screen').catch(() => { }); };
  const touch = why => { const b = $('mode'), pad = $('pad'), ax = e => { const r = pad.getBoundingClientRect(); tell({ ax: +((e.clientX - r.left) / r.width).toFixed(3) }); }; let dn = 0, wt = 0; tell({ tp: 1 }); const canMend = () => mine('water')?.presence.mn, fl = new Flick((d, p) => { if (walk || !canMend()) return; clearTimeout(wt); wt = 0; dn = 0; send('m', d, p); navigator.vibrate?.(12); }), press = () => { if (fl.busy) { wt = setTimeout(press, 40); return; } wt = 0; dn = 1; send('d'); }; pad.addEventListener('pointerdown', e => { if (walk) return; ax(e); if (canMend()) { clearTimeout(wt); wt = setTimeout(press, 140); } else press(); try { pad.setPointerCapture(e.pointerId); } catch { } }); pad.addEventListener('pointermove', e => { if (walk) return; if (dn) ax(e); else if (wt) fl.span(pad.clientWidth).move(e.clientX, e.clientY, pad.clientWidth, e.timeStamp / 1000); }); for (const n of ['pointerup', 'pointercancel']) pad.addEventListener(n, () => { if (wt) fl.end(1); if (wt) { clearTimeout(wt); press(); } if (dn) { dn = 0; send('u'); } }); b.hidden = false; const set = w => { walk = w; if (w) delete $('pad').dataset.off; else $('pad').dataset.off = 1; b.textContent = w ? 'Switch to casting' : 'Switch to walking'; if (!w) { tell({ mv: [0, 0] }); $('how').textContent = 'Tap here to cast, and again to set the hook. Hold to reach farther, or to wind in a fish. Swipe sideways to mend.'; } else hear(); }; b.onclick = () => set(!walk); set(false); go(); msg(why, 9000); };
  $('grip').onclick = async () => {
    $('grip').disabled = true; let ok = true; try { snd.start(false); } catch (e) { console.warn(e); }
    const D = window.DeviceMotionEvent, O = window.DeviceOrientationEvent;
    try {
      if (motionState === 'unavailable') ok = false;
      else if (motionState && motionState !== 'granted' && perms) { msg('Allow motion when asked. The page will reload once.'); const r = await perms.request(['motion']); const s = typeof r === 'string' ? r : r?.motion?.state ?? r?.motion ?? ''; if (/den|unavail|refus/.test(String(s))) ok = false; else { motionState = 'granted'; if (O?.requestPermission || D?.requestPermission) { $('grip').disabled = false; $('grip').textContent = 'Tap once more'; msg('Motion is allowed. One more tap.'); return; } } }
      if (ok) { const q = O?.requestPermission ? O : D?.requestPermission ? D : null; if (q) ok = await q.requestPermission() === 'granted'; }
    } catch (err) { console.warn(err); ok = false; }
    if (!ok) return touch('Motion is off, so tap to cast for now. To swing the phone instead, close this tab, scan the code again and choose Allow.');
    pr.listen(); setTimeout(() => { if (pr.live) { go(); } else { pr.stop(); touch('No movement is coming through, so tap instead. In the Claude app, open this in Safari or Chrome.'); } }, 1800);
  };
  $('centre').onclick = () => { pr.centre(); navigator.vibrate?.(20); }; $('rgo').onclick = () => { send('g'); $('rgo').hidden = true; };
  msg('Connecting'); const linked = await connect('rod', hear); if (!linked) msg(window.claude ? 'This page can’t reach your big screen. Check both are signed in to the same Claude account.' : 'This browser can’t reach your big screen. Try Safari or Chrome.'); else if (room.direct && !room.code) msg('Open Boreas on your big screen, choose “Use my phone as the rod”, and scan the code it shows.'); else if (!live) { const w = mine('water'); msg(w ? 'River found.' : 'Open Boreas on your big screen too.'); }
  try { perms = await window.claude?.use('permissions'); const s = await perms?.state?.('motion'); motionState = typeof s === 'string' ? s : s?.state ?? null; } catch { motionState = null; }
}

// ---------- title
const pick = async l => { light = l; store.set('light', l); snd.light = l; sim?.setLight(l); document.querySelectorAll('#lights button').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === l)); if (river && river.cur !== l) { await river.light(l).catch(console.error); river.fade = 0; } };
$('lights').onclick = e => { const l = e.target.dataset.l; if (l) pick(l); };
$('goHere').onclick = start; $('goPhone').onclick = () => { if (phone) rodMode(); else if (paired || mine('rod')?.presence.live) { paired = false; start(); } else { show('pair'); if (room?.direct) room.open().catch(() => { $('wait').textContent = 'Pairing needs an internet connection. The mouse works without one.'; }); } };
$('pairBack').onclick = () => show('pair', false); $('pairMouse').onclick = () => { show('pair', false); start(); }; $('quit').onclick = stop; $('letgo').onclick = letGo;
$('mute').onclick = () => { snd.mute(!snd.muted); $('mute').textContent = snd.muted ? 'Sound on' : 'Sound off'; };
$('qr').innerHTML = QR; if (!window.claude) { $('how2').textContent = 'Open it in Safari or Chrome.'; }
if (phone) { $('goPhone').textContent = 'This phone is the rod'; $('goHere').textContent = 'Fish on this phone alone'; }
window.boreas = { get river() { return river; }, get sim() { return sim; }, start };
if (phone && (location.hash.startsWith('#rod') || store.get('rod', sessionStorage))) rodMode();
else { pick(light); openRiver().then(async () => { if (!river?.cur) return; show('title'); requestAnimationFrame(() => $('title').classList.add('in')); const ok = await connect('water', () => { if (!playing) hearRod(); const p = mine('rod'); $('wait').textContent = p ? 'Phone found. Tap “Pick up the rod” on it.' : { offline: 'This computer can’t reach the pairing service. The mouse works meanwhile.', connecting: 'Getting the code ready' }[room?.state] || 'Waiting for your phone'; }); if (!ok) $('wait').textContent = window.claude ? 'This window can’t pair with a phone. Open the page in your browser, signed in to Claude.' : 'This browser can’t pair with a phone. The mouse works well here.'; else if (room.direct) $('qr').innerHTML = await qr(room.link); }); }
