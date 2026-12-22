/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * One shared baby. It keeps the latest locked copy and a version number, and passes
 * messages between the phones. It never has the key, so it can't read any of it.
 */
export const MAX_BODY = 1_500_000;
const MAX_PHONES = 6;
const KEEP_MS = 180 * 86_400_000;
const DAY = 86_400_000;

const hash = async text => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))), b => b.toString(16).padStart(2, '0')).join('');
const text = (x, max) => typeof x === 'string' && x.length > 0 && x.length <= max;

export class Room {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    // Answers without waking up, so an idle pair of phones costs nothing
    ctx.setWebSocketAutoResponse?.(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  async fetch() {
    if (this.ctx.getWebSockets().length >= MAX_PHONES) return new Response('Full', { status: 429 });
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client });
  }

  present(but) { return this.ctx.getWebSockets().filter(s => s !== but && s.deserializeAttachment()?.in); }
  send(ws, m) { try { ws.send(JSON.stringify(m)); } catch { /* it has gone */ } }
  tellPeers(gone) { const all = this.present(gone); for (const s of all) this.send(s, { t: 'peers', n: all.length - 1 }); }

  async webSocketMessage(ws, data) {
    let m;
    try { if (typeof data !== 'string' || data.length > MAX_BODY + 1000) throw 0; m = JSON.parse(data); } catch { this.send(ws, { t: 'big' }); return; }
    const { storage } = this.ctx;
    const who = ws.deserializeAttachment() ?? {};
    if (m?.t === 'hi') {
      if (!text(m.pass, 128)) return ws.close(1008, 'No');
      const pass = await hash(m.pass);
      let kept = await storage.get('pass');
      if (!kept && m.create === true) { await storage.put({ pass, v: 0, seen: Date.now() }); await storage.setAlarm(Date.now() + KEEP_MS); kept = pass; }
      if (kept !== pass) { this.send(ws, { t: 'gone' }); return ws.close(1000, 'Nothing here'); }
      const [v, body, id] = await Promise.all([storage.get('v'), storage.get('body'), storage.get('id')]);
      if (m.quiet !== true) ws.serializeAttachment({ in: true });
      this.send(ws, { t: 'now', v, body: body ?? null, id: id ?? null, n: this.present(ws).length });
      if (m.quiet !== true) this.tellPeers();
      return;
    }
    if (!who.in) return ws.close(1008, 'No');
    if (m.t === 'put') {
      if (!text(m.body, MAX_BODY) || !text(m.id, 64)) return this.send(ws, { t: 'big' });
      const v = await storage.get('v');
      if (v === undefined) return this.send(ws, { t: 'gone' });
      if (m.v !== v) return this.send(ws, { t: 'no', v, body: await storage.get('body') });
      const seen = await storage.get('seen'), now = Date.now();
      await storage.put({ v: v + 1, body: m.body, id: m.id, ...(now - seen > DAY && { seen: now }) });
      this.send(ws, { t: 'ok', v: v + 1, id: m.id });
      for (const s of this.present(ws)) this.send(s, { t: 'new', v: v + 1, body: m.body });
    } else if (m.t === 'say') {
      if (text(m.body, 4000)) for (const s of this.present(ws)) this.send(s, { t: 'say', body: m.body });
    } else if (m.t === 'end') {
      for (const s of this.present(ws)) { this.send(s, { t: 'gone' }); }
      await this.clear();
    }
  }
  webSocketClose(ws) { this.tellPeers(ws); }
  webSocketError(ws) { this.tellPeers(ws); }

  async clear() { await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); }
  /** Nobody has opened it for half a year: the copy is deleted. Each phone still has its own. */
  async alarm() {
    const seen = await this.ctx.storage.get('seen') ?? 0;
    if (Date.now() - seen >= KEEP_MS) await this.clear();
    else await this.ctx.storage.setAlarm(seen + KEEP_MS);
  }
}
