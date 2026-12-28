// How the phone finds the river. Inside Claude, open pages of one account share a room. Anywhere else, the two
// browsers talk straight to each other (WebRTC): the big screen shows a code, the phone scans it, and that is all.
// PeerJS's public broker only introduces them. To run your own, set globalThis.BOREAS_BROKER = { host, port, path, secure }.
const mem = { get: () => { try { return sessionStorage.getItem('boreas:link'); } catch { return null; } }, set: v => { try { sessionStorage.setItem('boreas:link', v); } catch { } } };
const scanned = /^#rod=([a-z0-9]{8,24})$/.exec(location.hash)?.[1]; if (scanned) mem.set(scanned); // read before anything touches the address
const fresh = () => [...crypto.getRandomValues(new Uint8Array(14))].map(b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
const library = () => window.Peer ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = new URL('./vendor/peerjs.min.js', import.meta.url).href; s.onload = ok; s.onerror = () => no(new Error('no pairing library')); document.head.append(s); });

export async function openRoom(role) {
  if (window.claude) return await window.claude.use?.('room') ?? null;
  return window.RTCPeerConnection ? direct(role) : null;
}
export async function qr(url) { const { default: make } = await import('./vendor/qrcode.js'); const q = make(0, 'M'); q.addData(url); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 2} ${y + 2}h1v1h-1z`; return `<svg viewBox="0 0 ${n + 4} ${n + 4}" role="img" aria-label="QR code that opens Boreas on your phone" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fffdf6"/><path fill="#2b231c" d="${d}"/></svg>`; }

function direct(role) {
  const water = role === 'water', me = {}, subs = []; let code = water ? mem.get() || fresh() : mem.get(), peer = null, conn = null, them = null, heard = 0, due = 0, again = 0, opening = null, tries = 0;
  const changed = () => subs.forEach(f => f()), up = () => !!conn?.open;
  const push = () => { due = 0; if (up()) conn.send(me); };
  const drop = () => { const c = conn; conn = null; them = null; try { c?.close(); } catch { } changed(); if (!water) redial(); };
  const redial = (ms = 2000) => { clearTimeout(again); again = setTimeout(dial, ms); };
  function wire(c) { // the newest phone wins, so picking up a different one just works
    if (conn && conn !== c) { const o = conn; conn = null; try { o.close(); } catch { } } conn = c; heard = Date.now();
    c.on('open', () => { if (c !== conn) return; heard = Date.now(); push(); changed(); });
    c.on('data', d => { if (c !== conn) return; heard = Date.now(); if (d && typeof d === 'object' && d.r) { them = d; changed(); } });
    c.on('close', () => { if (c === conn) drop(); }); c.on('error', () => { if (c === conn) drop(); });
  }
  function dial() { if (water || !code || !peer || peer.destroyed || up()) return; if (peer.disconnected) { try { peer.reconnect(); } catch { } return redial(); } if (!peer.open) return redial(500); wire(peer.connect('boreas-' + code, { serialization: 'json' })); redial(6000); }
  async function open() {
    await library(); const cfg = globalThis.BOREAS_BROKER || {}; peer = water ? new window.Peer('boreas-' + code, cfg) : new window.Peer(cfg);
    peer.on('open', () => { tries = 0; if (!water) dial(); }); peer.on('connection', c => { if (water) wire(c); else c.close(); });
    peer.on('disconnected', () => setTimeout(() => { if (peer && !peer.destroyed && peer.disconnected) try { peer.reconnect(); } catch { } }, 1500));
    peer.on('error', e => { if (e.type === 'peer-unavailable') { conn = null; redial(); } else if (e.type === 'unavailable-id' && ++tries < 8) { try { peer.destroy(); } catch { } setTimeout(() => open().catch(() => { }), 1500); } else if (/network|server|socket/.test(e.type) && ++tries < 30) setTimeout(() => { if (peer.destroyed) open().catch(() => { }); }, 3000); });
  }
  setInterval(() => { if (!conn) return; if (up()) conn.send(0); if (Date.now() - heard > 7000) drop(); }, 1500); // phones fall asleep without saying goodbye
  if (!water) document.addEventListener('visibilitychange', () => { if (!document.hidden && !up()) redial(100); });
  const room = {
    direct: true, get code() { return code; }, get link() { const u = new URL(location.href); u.hash = 'rod=' + code; return u.href; },
    open() { if (!code) return Promise.reject(new Error('no code')); mem.set(code); return opening ||= open().catch(e => { opening = null; throw e; }); },
    presence(p) { for (const k in p) if (p[k] === null) delete me[k]; else me[k] = p[k]; if (!due) due = setTimeout(push, 30); return Promise.resolve(); },
    peers: () => up() && them ? [{ peer: conn.connectionId, isMe: true, sameTab: false, presence: them, updatedAt: heard }] : [],
    onPeers(f) { subs.push(f); setTimeout(f); }
  };
  if (water ? mem.get() : code) room.open().catch(() => { }); // a reload picks up where it left off
  return room;
}
