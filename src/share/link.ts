/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { AppSavedData } from '../simulation/storage';
import { decodeBackup, encodeBackup } from '../backup/backup';
import { hasMine, merge } from './merge';
import { keysFrom, open, seal, type Keys } from './secret';

/** What the other phone says it is doing. Passed on, never kept. */
export interface Said { who: string; doing: string | null }
export type LinkStatus = 'connecting' | 'on' | 'off' | 'unreadable' | 'ended';

interface Host {
  /** This phone's copy, right now. */
  get(): AppSavedData;
  /** A newer copy to show. `mine` is false when it holds nothing this phone did. */
  set(save: AppSavedData, before: AppSavedData): void;
  /** The first answer has come: is anyone else looking after the baby? */
  settled(alone: boolean): void;
  status(s: LinkStatus): void;
  peers(n: number): void;
  said(s: Said): void;
  /** The version both sides now agree on, to be remembered. */
  agreed(v: number, save: AppSavedData): void;
}
export type Socket = Pick<WebSocket, 'send' | 'close' | 'readyState'> & { onopen: unknown; onmessage: unknown; onclose: unknown };

const WITH_COMPANY = 10_000, ALONE = 60_000, SILENT = 25_000, DEAD = 50_000, PING = 20_000;
const WAITS = [1000, 2000, 5000, 10_000, 20_000, 30_000];

/**
 * Keeps two phones on one baby. Only one phone lets time pass at once: whoever last did
 * something. If that phone goes quiet, the other takes over.
 */
export class SharedLink {
  private keys: Keys | null = null;
  private socket: Socket | null = null;
  private live = false;
  private mineToRun = false;
  private others = 0;
  private heard = 0;
  private sentAt = 0;
  private sending: { id: string; save: AppSavedData } | null = null;
  private again = false;
  private tries = 0;
  private stopped = false;
  private queue: Promise<void> = Promise.resolve();
  private retry: ReturnType<typeof setTimeout> | undefined;
  private beat: ReturnType<typeof setInterval> | undefined;
  private lastWord = 0;
  private lastPing = 0;
  private words: Said | null = null;

  constructor(private secret: string, private v: number, private base: AppSavedData | null, private host: Host, private url: string,
    private create = false, private dial: (url: string) => Socket = u => new WebSocket(u)) {}

  start() {
    this.stopped = false;
    this.beat ??= setInterval(() => this.tick(), 2000);
    void this.connect();
  }
  /** Sends anything unsent, then hangs up. The other phone takes over at once. */
  async rest() {
    this.stopped = true;
    clearTimeout(this.retry); clearInterval(this.beat); this.beat = undefined;
    if (this.live && !this.sending && this.base && (this.mineToRun || hasMine(this.base, this.host.get()))) await this.send().catch(() => {});
    const s = this.socket; this.drop(); s?.close();
  }
  /** Ends it for everyone. True once the service has deleted its copy. */
  end(): boolean {
    if (!this.live) return false;
    this.put({ t: 'end' });
    void this.quit();
    return true;
  }
  /** Leaves quietly, sending nothing. The other phone carries on. */
  leave() { void this.quit(); }
  private async quit() { this.stopped = true; clearTimeout(this.retry); clearInterval(this.beat); this.beat = undefined; const s = this.socket; this.drop(); setTimeout(() => s?.close(), 500); }

  /** Should this phone let time pass? */
  running(): boolean { return !this.live || this.mineToRun || this.others === 0 || Date.now() - this.heard > SILENT; }

  /** The player did something, or something happened. */
  changed() {
    if (!this.live || !this.base) return;
    if (this.mineToRun || hasMine(this.base, this.host.get())) void this.send();
  }
  say(words: Said) { this.words = words; void this.speak(); }
  private async speak() {
    if (!this.live || !this.words || !this.keys || !this.others) return;
    this.lastWord = Date.now();
    this.put({ t: 'say', body: await seal(this.keys.key, this.words) });
  }

  private tick() {
    const now = Date.now();
    if (!this.live) return;
    if (now - this.lastPing > PING) { this.lastPing = now; try { this.socket?.send('ping'); } catch { /* the close handler deals with it */ } }
    if (now - this.alive > DEAD) { const s = this.socket; this.drop(); s?.close(); this.again_(); return; }
    if (this.words?.doing && now - this.lastWord > 8000) void this.speak();
    if (this.running() && now - this.sentAt > (this.others ? WITH_COMPANY : ALONE)) { this.mineToRun = true; void this.send(); }
  }
  private alive = 0;
  private compared = false;

  private put(m: object) { try { this.socket?.send(JSON.stringify(m)); } catch { /* the close handler deals with it */ } }
  private drop() {
    if (this.socket) { this.socket.onopen = this.socket.onmessage = this.socket.onclose = null; }
    this.socket = null; this.live = false; this.others = 0; this.host.peers(0);
  }
  private again_() {
    if (this.stopped) return;
    this.host.status('off');
    clearTimeout(this.retry);
    this.retry = setTimeout(() => void this.connect(), WAITS[Math.min(this.tries++, WAITS.length - 1)]);
  }
  /** The network is back, or the player came back: don't wait for the next try. */
  hurry() { if (!this.stopped && !this.socket) { clearTimeout(this.retry); this.tries = 0; void this.connect(); } }

  private async connect() {
    this.keys ??= await keysFrom(this.secret);
    if (this.stopped || this.socket) return;
    let s: Socket;
    try { s = this.dial(`${this.url}/${this.keys.room}`); } catch { this.again_(); return; }
    this.socket = s; this.alive = Date.now();
    s.onopen = () => this.put({ t: 'hi', pass: this.keys!.pass, ...(this.create && { create: true }) });
    s.onmessage = (e: MessageEvent) => {
      this.alive = Date.now();
      if (e.data === 'pong') return;
      // One at a time, in order: unlocking takes a moment
      this.queue = this.queue.then(() => (this.socket === s ? this.hear(JSON.parse(String(e.data))) : undefined)).catch(() => {});
    };
    s.onclose = () => { if (this.socket === s) { this.drop(); this.again_(); } };
  }

  private async hear(m: { t: string; v: number; body?: string; id?: string; n: number }) {
    switch (m.t) {
      case 'now': {
        this.tries = 0; this.create = false;
        const mineArrived = this.sending !== null && m.id === this.sending.id;
        if (mineArrived) this.agree(m.v, this.sending!.save);
        this.sending = null;
        this.others = m.n;
        // The first time after opening, always compare: the app may have closed between agreeing on a copy and saving it
        if (m.body && (m.v !== this.v || !this.compared)) { if (!await this.take(m.v, m.body)) return; }
        this.compared = true;
        this.live = true; this.heard = Date.now(); this.sentAt = Date.now();
        this.host.status('on'); this.host.peers(m.n); this.host.settled(m.n === 0);
        if (!m.body) { this.base ??= this.host.get(); this.mineToRun = true; await this.send(); } else {
          // First one here: whatever happened while everyone was away is this phone's to tell
          if (m.n === 0) this.mineToRun = true;
          this.changed();
        }
        void this.speak();
        break;
      }
      case 'ok':
        if (this.sending?.id !== m.id) break;
        this.agree(m.v, this.sending!.save); this.sending = null; this.mineToRun = true;
        if (this.again) { this.again = false; this.changed(); }
        break;
      case 'no':
        this.sending = null; this.again = false;
        if (m.v !== this.v && m.body) await this.take(m.v, m.body);
        this.changed();
        break;
      case 'new': this.heard = Date.now(); if (m.body) await this.take(m.v, m.body); break;
      case 'say': this.heard = Math.max(this.heard, 0); if (m.body) this.host.said(await open(this.keys!.key, m.body) as Said); break;
      case 'peers': { const joined = m.n > this.others; this.others = m.n; this.host.peers(m.n); if (joined) void this.speak(); break; }
      case 'gone': void this.quit(); this.host.status('ended'); break;
      case 'big': this.sending = null; this.host.status('unreadable'); break;
    }
  }
  private agree(v: number, save: AppSavedData) { this.v = v; this.base = save; this.host.agreed(v, save); }

  private async take(v: number, body: string): Promise<boolean> {
    let theirs: AppSavedData;
    try { theirs = decodeBackup(await open(this.keys!.key, body) as string, false); }
    catch { void this.quit(); this.host.status('unreadable'); return false; }
    const before = this.host.get();
    const m = merge(this.base ?? theirs, before, theirs);
    this.agree(v, theirs);
    this.mineToRun = false;
    this.host.set(m.save, before);
    if (m.mine && this.live) void this.send();
    return true;
  }

  private async send() {
    if (this.sending) { this.again = true; return; }
    if (!this.live || !this.keys) return;
    const save = this.host.get(), id = crypto.randomUUID();
    this.sending = { id, save }; this.sentAt = Date.now();
    const base = this.v;
    let body: string;
    // A copy that can't be packed must not block the next one; the browser copy is still being saved
    try { body = await seal(this.keys.key, encodeBackup(save)); } catch { if (this.sending?.id === id) this.sending = null; this.host.status('unreadable'); return; }
    if (this.sending?.id !== id) return;
    this.put({ t: 'put', id, v: base, body });
  }
}

/** Asks for a shared baby once, without joining. Null when there's nothing under that code. */
export async function peek(secret: string, url: string, dial: (url: string) => Socket = u => new WebSocket(u)): Promise<{ v: number; save: AppSavedData } | null> {
  const keys = await keysFrom(secret);
  return new Promise((resolve, reject) => {
    const s = dial(`${url}/${keys.room}`);
    const late = setTimeout(() => { finish(); reject(new Error('late')); }, 12_000);
    const finish = () => { clearTimeout(late); s.onclose = null; s.close(); };
    s.onopen = () => s.send(JSON.stringify({ t: 'hi', pass: keys.pass, quiet: true }));
    s.onclose = () => { clearTimeout(late); reject(new Error('closed')); };
    s.onmessage = async (e: MessageEvent) => {
      const m = JSON.parse(String(e.data));
      if (m.t === 'gone') { finish(); resolve(null); return; }
      if (m.t !== 'now') return;
      finish();
      if (!m.body) { resolve(null); return; }
      try { resolve({ v: m.v, save: decodeBackup(await open(keys.key, m.body) as string, false) }); } catch { reject(new Error('unreadable')); }
    };
  });
}
