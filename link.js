// How the phone finds the river. Inside Claude, open pages of one account share a room. Anywhere else, the big screen
// shows a code and the phone scans it. From then on both sides pass small messages through public relays (MQTT over a
// secure web socket, which gets through almost any network), locked with a key made from that code, so the relays carry
// only noise. If the two browsers can also reach each other directly, they quietly switch to that, because it's quicker.
// To use your own relays, set globalThis.BOREAS_RELAYS = ['wss://…'] before main.js loads.
const RELAYS = globalThis.BOREAS_RELAYS || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://mqtt.eclipseprojects.io:443/mqtt'];
const STUN = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
const keep = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch { } return null; }, KEY = 'boreas:link';
const scanned = /^#rod=([a-z0-9]{8,24})$/.exec(location.hash)?.[1]; if (scanned) keep(KEY, scanned); // read before anything touches the address
const pick = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
const utf = new TextEncoder(), txt = new TextDecoder();

export async function openRoom(role) {
  if (window.claude) return await window.claude.use?.('room') ?? null;
  return window.WebSocket && globalThis.crypto?.subtle ? scannedRoom(role) : null;
}
export async function qr(url) { const { default: make } = await import('./vendor/qrcode.js'); const q = make(0, 'M'); q.addData(url); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 2} ${y + 2}h1v1h-1z`; return `<svg viewBox="0 0 ${n + 4} ${n + 4}" role="img" aria-label="QR code that opens Boreas on your phone" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fffdf6"/><path fill="#2b231c" d="${d}"/></svg>`; }

// ---------- just enough MQTT to post to one topic and listen to another
class Relay {
  constructor(url, hear, speak, on) { Object.assign(this, { url, hear, speak, on, up: false, wait: 800 }); this.open(); }
  open() {
    clearTimeout(this.again); let s; try { s = new WebSocket(this.url, 'mqtt'); } catch { return; } this.s = s; s.binaryType = 'arraybuffer'; let buf = new Uint8Array(0); this.beat = Date.now();
    const slow = setTimeout(() => { if (!this.up) this.close(s); }, 9000);
    s.onopen = () => this.put(0x10, [...str('MQTT'), 4, 2, 0, 40, ...str('boreas-' + pick(12))]);
    s.onmessage = e => { this.beat = Date.now(); const d = new Uint8Array(e.data), j = new Uint8Array(buf.length + d.length); j.set(buf); j.set(d, buf.length); buf = j;
      for (;;) { let n = 0, k = 1, c = 0; do { if (k >= buf.length) return; n += (buf[k] & 127) << 7 * c++; } while (buf[k++] & 128 && c < 4); if (buf.length < k + n) return; const type = buf[0] >> 4, b = buf.slice(k, k + n); buf = buf.slice(k + n);
        if (type === 2) { if (b[1]) return this.close(s); clearTimeout(slow); this.put(0x82, [0, 1, ...str(this.hear), 0]); } else if (type === 9) { this.up = true; this.wait = 800; this.on(this, null); } else if (type === 3) this.on(this, b.slice(2 + (b[0] << 8 | b[1]))); } };
    s.onclose = s.onerror = () => { clearTimeout(slow); this.close(s); };
  }
  close(s = this.s) { if (s !== this.s) return; this.s = null; this.up = false; s.onopen = s.onmessage = s.onclose = s.onerror = null; try { s.close(); } catch { } this.again = setTimeout(() => this.open(), this.wait); this.wait = Math.min(12000, this.wait * 1.8); }
  put(h, b) { let n = b.length; const l = []; do { l.push(n & 127 | (n > 127 ? 128 : 0)); n >>= 7; } while (n); const o = new Uint8Array(1 + l.length + b.length); o[0] = h; o.set(l, 1); o.set(b, 1 + l.length); if (this.s?.readyState === 1) this.s.send(o); }
  post(d) { if (!this.up || this.s.bufferedAmount > 6000) return; const t = str(this.speak), b = new Uint8Array(t.length + d.length); b.set(t); b.set(d, t.length); this.put(0x30, b); }
  ping() { if (!this.s || !this.up) return; if (Date.now() - this.beat > 50000) this.close(); else this.put(0xc0, []); }
}
const str = s => { const b = utf.encode(s); return [b.length >> 8, b.length & 255, ...b]; };

function scannedRoom(role) {
  const water = role === 'water', code = water ? keep(KEY) || pick(14) : keep(KEY), me = {}, subs = []; let id = pick(10), born = Date.now(), n = 0, relays = null, best = null, them = null, due = 0, last = 0, was = false, opening = null, began = 0, key = null, pc = null, dc = null, dcHeard = 0, tries = 0, sigs = new Set();
  const changed = () => subs.forEach(f => { try { f(); } catch (e) { console.warn(e); } }), live = () => !!them && Date.now() - them.at < 6000, near = () => dc?.readyState === 'open' && Date.now() - dcHeard < 2600;
  const lock = async o => { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, utf.encode(JSON.stringify(o)))), r = new Uint8Array(12 + c.length); r.set(iv); r.set(c, 12); return r; };
  const unlock = async b => JSON.parse(txt.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, key, b.slice(12))));
  const wrap = x => ({ i: id, t: born, n: ++n, ...x });
  async function overRelays(o, all) { const b = await lock(o); const to = !all && best?.up ? [best] : relays; for (const r of to) r.post(b); }
  function push(all) { clearTimeout(due); due = 0; last = Date.now(); if (!relays) return; const o = wrap({ p: me }); if (near()) { try { dc.send(JSON.stringify(o)); } catch { } if (!all) return; } else if (dc?.readyState === 'open' && all) try { dc.send(JSON.stringify(o)); } catch { } overRelays(o, all).catch(() => { }); }
  function heard(o, via) { // the whole of what the other side is saying, never just the change, so a lost message costs nothing
    if (!o || typeof o !== 'object' || typeof o.i !== 'string' || !(o.n > 0)) return; const now = Date.now();
    if (them && o.i !== them.i && o.t < them.t && now - them.at < 3000) return; // the newest phone wins, so picking up a different one just works
    if (!them || them.i !== o.i) { them = { i: o.i, t: o.t, n: 0, at: now, p: null }; hang(); tries = 0; best = null; push(true); }
    them.at = now; if (via) { if (!best?.up) best = via; } else dcHeard = now;
    if (o.sig) { const k = o.i + o.n; if (!sigs.has(k)) { sigs.add(k); signal(o.sig).catch(() => { }); } return; }
    if (!(o.n > them.n) || !o.p || typeof o.p !== 'object') return; them.n = o.n; them.p = o.p; was = true; changed(); if (!water && !pc && tries < 3) call();
  }
  // ---- the shortcut: phone calls, big screen answers, both through the relays
  const hang = () => { try { dc?.close(); } catch { } try { pc?.close(); } catch { } pc = dc = null; };
  const ready = p => new Promise(r => { if (p.iceGatheringState === 'complete') return r(); p.addEventListener('icegatheringstatechange', () => p.iceGatheringState === 'complete' && r()); setTimeout(r, 1500); });
  const line = () => { hang(); const p = pc = new RTCPeerConnection({ iceServers: STUN }); p.onconnectionstatechange = () => { if (p === pc && /failed|closed/.test(p.connectionState)) hang(); }; return p; };
  const attach = c => { dc = c; c.onopen = () => { dcHeard = Date.now(); push(true); }; c.onmessage = e => { if (c !== dc) return; try { heard(JSON.parse(e.data), null); } catch { } }; };
  async function call() { if (!window.RTCPeerConnection || keep('boreas:relay')) return; tries++; const p = line(); attach(p.createDataChannel('line')); await p.setLocalDescription(await p.createOffer()); await ready(p); if (p !== pc) return; overRelays(wrap({ sig: { offer: p.localDescription.sdp } }), true); setTimeout(() => { if (p === pc && dc?.readyState !== 'open') { hang(); } }, 12000); }
  async function signal(s) {
    if (s.offer && water && window.RTCPeerConnection) { const p = line(); p.ondatachannel = e => { if (p === pc) attach(e.channel); }; await p.setRemoteDescription({ type: 'offer', sdp: s.offer }); await p.setLocalDescription(await p.createAnswer()); await ready(p); if (p === pc) overRelays(wrap({ sig: { answer: p.localDescription.sdp } }), true); }
    else if (s.answer && !water && pc?.signalingState === 'have-local-offer') await pc.setRemoteDescription({ type: 'answer', sdp: s.answer });
  }
  async function open() {
    const h = async t => new Uint8Array(await crypto.subtle.digest('SHA-256', utf.encode(t + code))), hex = [...(await h('boreas room '))].slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join('');
    key = await crypto.subtle.importKey('raw', (await h('boreas key ')).slice(0, 16), 'AES-GCM', false, ['encrypt', 'decrypt']); began = Date.now(); const T = `boreas/${hex}/`;
    relays = RELAYS.map(u => new Relay(u, T + (water ? 'r' : 'w'), T + role[0], (r, d) => { if (d) unlock(d).then(o => heard(o, r)).catch(() => { }); else { push(true); changed(); } }));
    let c = 0; setInterval(() => { c++; if (c % 20 === 0) relays.forEach(r => r.ping()); if (Date.now() - last > 900) push(!live() || c % 5 === 0); if (best && them && !near() && Date.now() - them.at > 2500) best = null; if (dc?.readyState === 'open' && Date.now() - dcHeard > 6000) hang(); if (was !== live() || !live()) { was = live(); changed(); } }, 1000);
    const wake = () => { if (document.hidden) return; relays.forEach(r => { if (!r.up) { r.wait = 800; r.close(); } }); if (!live()) { born = Date.now(); id = pick(10); n = 0; } push(true); }; document.addEventListener('visibilitychange', wake); addEventListener('online', wake); // phones fall asleep without saying goodbye
  }
  const room = {
    direct: true, code, get link() { const u = new URL(location.href); u.hash = 'rod=' + code; return u.href; },
    get state() { return live() ? near() ? 'direct' : 'relayed' : relays?.some(r => r.up) ? 'waiting' : relays && Date.now() - began > 8000 ? 'offline' : 'connecting'; },
    open() { if (!code) return Promise.reject(new Error('no code')); keep(KEY, code); return opening ||= open().catch(e => { opening = null; throw e; }); },
    presence(p) { for (const k in p) if (p[k] === null) delete me[k]; else me[k] = p[k]; if (!due && relays) due = setTimeout(push, Math.max(0, (near() ? 22 : 42) - (Date.now() - last))); return Promise.resolve(); },
    peers: () => live() && them.p ? [{ peer: them.i, isMe: true, sameTab: false, presence: them.p, updatedAt: them.at }] : [],
    onPeers(f) { subs.push(f); setTimeout(f); }
  };
  if (water ? keep(KEY) : code) room.open().catch(() => { }); // a reload picks up where it left off
  return room;
}
