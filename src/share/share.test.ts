/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
// The service itself, not a stand-in
import { Room } from '../../worker/room.js';
import { encodeBackup } from '../backup/backup';
import { INITIAL_MILESTONES } from '../simulation/initialData';
import { SimulationEngine } from '../simulation/engine';
import { accumulateAction } from '../simulation/dayLog';
import { getDefaultSettings, type AppSavedData } from '../simulation/storage';
import { createMockBaby, createMockParents, createMockState } from '../simulation/testUtils';
import { peek, SharedLink, type Said, type Socket } from './link';
import { hasMine, merge, theyDid } from './merge';
import { inviteLink, keysFrom, newSecret, open, readCode, seal, spaced } from './secret';

const T0 = new Date(2026, 5, 10, 13, 0).getTime();
const family = createMockParents();
const [SAM, RILEY] = family.map(p => p.id);
const start = (): AppSavedData => ({
  userProfile: { id: 'u', motivation: 'curious_adult', householdType: 'two_parent', primaryParentName: 'Sam', partnerName: 'Riley', onboardingCompleted: true, activeParentId: SAM, createdAt: T0 },
  // Long enough that locked text, which is random letters, can't spell it by chance
  baby: createMockBaby({ name: 'Leonora Marigold', birthTimestamp: T0 - 20 * 864e5, developmentalAgeDays: 20 }),
  babyState: createMockState({ hunger: 70, sleepiness: 30, diaperSoiled: 60, diaperType: 'wet', gasDiscomfort: 10, comfort: 60, isSleeping: false, mood: 'fussy' }),
  parents: family, settings: { ...getDefaultSettings(), simulatedTimeMs: T0, lastRealTimestampMs: T0 },
  actionRecords: [], events: [], journalEntries: [], milestones: INITIAL_MILESTONES, dayLogs: [],
});
const as = (s: AppSavedData, me: string): AppSavedData => ({ ...s, userProfile: { ...s.userProfile!, activeParentId: me } });
const act = (s: AppSavedData, kind: string, params: object = {}): AppSavedData => {
  const r = SimulationEngine.applyAction(kind, s.baby!, s.babyState!, s.parents, s.userProfile!.activeParentId, s.settings, params);
  return { ...s, baby: r.nextBaby, babyState: r.nextState, parents: r.nextParents, actionRecords: [r.record, ...s.actionRecords], dayLogs: accumulateAction(s.dayLogs, 20, r.record) };
};
const later = (s: AppSavedData, ms: number): AppSavedData => ({ ...s, settings: { ...s.settings, simulatedTimeMs: s.settings.simulatedTimeMs + ms, lastRealTimestampMs: s.settings.lastRealTimestampMs! + ms } });
const note = (id: string, words: string) => ({ id, dayNumber: 1, simDateString: 'x', title: 't', summary: '', reflection: '', educationalInsight: '', stats: { feedsCount: 0, diapersCount: 0, sleepHoursTotal: 0, cryingMinutesTotal: 0, avgParentStress: 0, derivedFromLog: true }, milestonesEarned: [], parentNotes: words });

describe('the code', () => {
  it('survives being read aloud, typed badly, or pasted with the whole message', () => {
    for (let i = 0; i < 200; i++) {
      const s = newSecret();
      expect(s).toHaveLength(20);
      expect(readCode(spaced(s))).toBe(s);
      expect(readCode(` ${spaced(s).toLowerCase().replace(/-/g, ' ')} `)).toBe(s);
      expect(readCode(`Come and help: ${inviteLink(s, 'https://x.test/P/#old')}\n\nOr enter ${spaced(s)}`)).toBe(s);
      expect(readCode(s.replace(/0/g, 'o').replace(/1/g, 'l'))).toBe(s);
    }
    for (const bad of ['', 'hello', 'ABCD-1234', `${'A'.repeat(21)}`, `${'A'.repeat(19)}!`]) expect(readCode(bad)).toBeNull();
  });
  it('locks everything: only the same code opens it, and the service gets nothing it could open it with', async () => {
    const a = newSecret(), k = await keysFrom(a), sealed = await seal(k.key, { name: 'Mia', secretWords: 'x'.repeat(5000) });
    expect(await open((await keysFrom(a)).key, sealed)).toEqual({ name: 'Mia', secretWords: 'x'.repeat(5000) });
    await expect(open((await keysFrom(newSecret())).key, sealed)).rejects.toThrow();
    await expect(open(k.key, sealed.slice(0, 40) + (sealed[40] === 'A' ? 'B' : 'A') + sealed.slice(41))).rejects.toThrow();
    expect(atob(sealed)).not.toContain('secretWords');
    expect(k.key.extractable).toBe(false);
    expect(k.room + k.pass).not.toContain(a.toLowerCase());
  });
});

describe('bringing two phones together', () => {
  it('counts both when both act at once', () => {
    const base = start(), a = act(as(base, SAM), 'feed', { amountMl: 90 }), b = act(as(base, RILEY), 'change_diaper');
    const r = merge(base, b, a);
    expect(r.mine).toBe(true);
    expect(r.save.actionRecords.map(x => x.actionType).sort()).toEqual(['change_diaper', 'feed']);
    expect(r.save.babyState!.hunger).toBeCloseTo(a.babyState!.hunger, 5);
    expect(r.save.babyState!.diaperSoiled).toBe(0);
    expect(r.save.babyState!.diaperType).toBe('clean');
    expect(r.save.dayLogs[0]).toMatchObject({ feeds: 1, diaperChanges: 1, userActions: 2 });
    expect(r.save.userProfile!.activeParentId).toBe(RILEY);
    // Once it has gone across there is nothing left to send
    expect(merge(a, r.save, r.save).mine).toBe(false);
    expect(hasMine(r.save, r.save)).toBe(false);
  });
  it("doesn't let passing time win, or repeat what already arrived", () => {
    const base = start(), mine = later(as(base, RILEY), 60_000), theirs = act(later(base, 30_000), 'feed', { amountMl: 90 });
    expect(hasMine(base, mine)).toBe(false);
    expect(merge(base, mine, theirs)).toMatchObject({ mine: false, save: { babyState: theirs.babyState } });
    const sent = act(as(base, RILEY), 'burp');
    expect(merge(base, sent, sent).mine).toBe(false);
  });
  it('keeps care given with no signal, and the baby as whoever was there last left them', () => {
    const base = start(), theirs = act(later(base, 600_000), 'change_diaper');
    const offline = act(later(as(base, RILEY), 5 * 3_600_000), 'feed', { amountMl: 120 });
    const r = merge(base, offline, theirs);
    expect(r.save.actionRecords).toHaveLength(2);
    expect(r.save.babyState).toEqual(offline.babyState);
    expect(r.save.settings.simulatedTimeMs).toBe(offline.settings.simulatedTimeMs);
    const early = merge(base, act(later(as(base, RILEY), 600_000), 'feed', { amountMl: 120 }), act(later(base, 5 * 3_600_000), 'change_diaper'));
    expect(early.save.settings.simulatedTimeMs).toBe(T0 + 5 * 3_600_000);
    expect(early.save.actionRecords).toHaveLength(2);
    expect(early.save.babyState!.diaperSoiled).toBe(0);
  });
  it('loses nobody\'s words, moments, places or choices', () => {
    const base = { ...start(), journalEntries: [note('one', 'before')] };
    const baby = base.baby!;
    const a = { ...base, journalEntries: [note('two', 'from Sam'), note('one', 'before, and Sam')], baby: { ...baby, life: { moments: { a: 'x' }, foods: { pear: 2 }, seen: ['ducks'], outings: 1, games: {} } } };
    const b = { ...as(base, RILEY), journalEntries: [note('three', 'from Riley'), note('one', 'Riley says')], baby: { ...baby, room: { wall: 'sky', rug: 'sea', hang: 'none' } as const, life: { moments: { b: 'y' }, foods: { pear: 1 }, seen: ['swing'], outings: 1, games: { faces: 1 } } } };
    const { save, mine } = merge(base, b, a);
    expect(mine).toBe(true);
    expect(save.journalEntries.map(j => j.id).sort()).toEqual(['one', 'three', 'two']);
    expect(save.journalEntries.find(j => j.id === 'one')!.parentNotes).toBe('before, and Sam\n\nRiley says');
    expect(save.baby!.life).toMatchObject({ moments: { a: 'x', b: 'y' }, foods: { pear: 3 }, outings: 2, games: { faces: 1 } });
    expect(save.baby!.life!.seen.sort()).toEqual(['ducks', 'swing']);
    expect(save.baby!.room).toEqual({ wall: 'sky', rug: 'sea', hang: 'none' });
  });
  it("leaves each phone's own settings alone", () => {
    const base = start();
    const mine = { ...as(base, RILEY), settings: { ...base.settings, soundEffectsEnabled: false, nighttimeAlertsEnabled: true, unitSystem: 'imperial' as const } };
    const { save } = merge(base, mine, { ...base, settings: { ...base.settings, soundEffectsEnabled: true, unitSystem: 'metric', difficulty: 'hardcore' } });
    expect(save.settings).toMatchObject({ soundEffectsEnabled: false, nighttimeAlertsEnabled: true, unitSystem: 'imperial', difficulty: 'hardcore' });
  });
  it('says what the other parent did, and only that', () => {
    let s = as(start(), RILEY);
    for (const k of ['feed', 'feed', 'burp', 'change_diaper']) s = act(s, k, { amountMl: 60 });
    s = act(as(s, SAM), 'observe');
    expect(theyDid(s.actionRecords, 0, SAM, s.parents, 'Mia')).toBe(`${s.parents[1].name} fed Mia twice, winded Mia and changed a nappy.`);
    expect(theyDid(s.actionRecords, T0, SAM, s.parents, 'Mia')).toBeNull();
  });
});

// ---- The service and real links, joined by an imaginary wire ----
class Wire {
  store = new Map<string, unknown>(); alarm: number | null = null; ends: any[] = []; up = true;
  room: any;
  constructor() {
    const storage = {
      get: async (k: string) => this.store.get(k),
      put: async (a: any, b?: unknown) => { if (typeof a === 'string') this.store.set(a, b); else for (const [k, v] of Object.entries(a)) this.store.set(k, v); },
      setAlarm: async (t: number) => { this.alarm = t; }, deleteAlarm: async () => { this.alarm = null; }, deleteAll: async () => this.store.clear(),
    };
    this.room = new Room({ storage, getWebSockets: () => this.ends }, {});
  }
  work: Promise<unknown> = Promise.resolve();
  dial = (): Socket => {
    const client: any = { readyState: 0, onopen: null, onmessage: null, onclose: null };
    let tag: unknown = null;
    const server: any = {
      send: (d: string) => { queueMicrotask(() => client.onmessage?.({ data: d })); }, close: () => hang(),
      serializeAttachment: (x: unknown) => { tag = x; }, deserializeAttachment: () => tag,
    };
    const hang = () => { if (!this.ends.includes(server)) return; this.ends = this.ends.filter(e => e !== server); this.room.webSocketClose(server); queueMicrotask(() => client.onclose?.({})); };
    client.close = hang; client.cut = hang;
    client.send = (d: string) => { if (d === 'ping') { queueMicrotask(() => client.onmessage?.({ data: 'pong' })); return; } this.work = this.work.then(() => this.room.webSocketMessage(server, d)); };
    queueMicrotask(() => { if (!this.up) { client.onclose?.({}); return; } this.ends.push(server); client.onopen?.({}); });
    this.wires.push(client);
    return client;
  };
  wires: any[] = [];
}
class Phone {
  said: Said | null = null; status = ''; peers = 0; alone: boolean | null = null; v: number; base: AppSavedData | null; link: SharedLink;
  constructor(public save: AppSavedData, secret: string, wire: Wire, v = 0) {
    this.v = v; this.base = v ? save : null;
    this.link = new SharedLink(secret, v, this.base, {
      get: () => this.save, set: s => { this.save = s; }, settled: a => { this.alone = a; }, status: s => { this.status = s; }, peers: n => { this.peers = n; },
      said: s => { this.said = s; }, agreed: (n, s) => { this.v = n; this.base = s; },
    }, 'wss://x', v === 0, wire.dial);
  }
  do(kind: string, params: object = { amountMl: 60 }) { this.save = act(this.save, kind, params); this.link.changed(); }
}
// Waits for the work itself, not for a length of time, so a slow machine can't fail it
let locking = 0;
const watchLocks = () => { for (const name of ['encrypt', 'decrypt', 'importKey', 'deriveKey', 'deriveBits', 'digest'] as const) {
  const real = (crypto.subtle[name] as (...a: unknown[]) => Promise<unknown>).bind(crypto.subtle);
  vi.spyOn(crypto.subtle, name as 'encrypt').mockImplementation(((...a: unknown[]) => { locking++; return real(...a).finally(() => { locking--; }); }) as never);
} };
const settle = async (ms = 60) => {
  await vi.advanceTimersByTimeAsync(ms);
  for (let quiet = 0; quiet < 25; quiet = locking ? 0 : quiet + 1) { await new Promise(r => setImmediate(r)); await vi.advanceTimersByTimeAsync(0); }
};

it('starts from a copy that can be sent', () => { expect(() => encodeBackup(start())).not.toThrow(); });

describe('two phones and the service', () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'], now: T0 }); vi.stubGlobal('CompressionStream', undefined); watchLocks(); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
  const pair = async () => {
    const secret = newSecret(), wire = new Wire(), sam = new Phone(start(), secret, wire);
    sam.link.start(); await settle();
    const got = (await Promise.all([peek(secret, 'wss://x', wire.dial), settle()]))[0]!;
    const riley = new Phone(as(got.save, RILEY), secret, wire, got.v);
    riley.link.start(); await settle();
    return { secret, wire, sam, riley };
  };

  it('starts, is found by its code, and joins', async () => {
    const { wire, sam, riley } = await pair();
    expect([sam.status, riley.status, sam.peers, riley.peers, riley.alone]).toEqual(['on', 'on', 1, 1, false]);
    expect(riley.save.baby!.name).toBe(sam.save.baby!.name);
    expect(JSON.stringify([...wire.store])).not.toContain(sam.save.baby!.name);
    expect((await Promise.all([peek(newSecret(), 'wss://x', new Wire().dial), settle()]))[0]).toBeNull();
    expect([sam.link.running(), riley.link.running()]).toEqual([true, false]);
  });
  it('shows what one does on the other, back and forth, and only one lets time pass', async () => {
    const { sam, riley } = await pair();
    riley.do('feed'); await settle();
    expect(sam.save.actionRecords).toHaveLength(1);
    expect(sam.save.babyState).toEqual(riley.save.babyState);
    expect([sam.link.running(), riley.link.running()]).toEqual([false, true]);
    sam.do('burp'); await settle();
    expect(riley.save.actionRecords.map(r => r.performedByParentId)).toEqual([SAM, RILEY]);
    sam.link.say({ who: SAM, doing: 'cuddle' }); await settle();
    expect(riley.said).toEqual({ who: SAM, doing: 'cuddle' });
  });
  it('keeps both when they act in the same instant, however often', async () => {
    const { sam, riley } = await pair();
    const kinds = ['feed', 'burp', 'change_diaper', 'cuddle', 'observe'];
    for (let i = 0; i < 40; i++) {
      sam.do(kinds[i % 5]); riley.do(kinds[(i + 2) % 5]);
      if (i % 3 === 0) await settle(5);
    }
    await settle(500);
    expect(sam.save.actionRecords).toHaveLength(80);
    expect(new Set(sam.save.actionRecords.map(r => r.id))).toEqual(new Set(riley.save.actionRecords.map(r => r.id)));
    expect(sam.save.babyState).toEqual(riley.save.babyState);
    expect(sam.save.dayLogs).toEqual(riley.save.dayLogs);
    expect(sam.save.dayLogs[0].userActions).toBe(80);
    expect([sam.link.running(), riley.link.running()].filter(Boolean)).toHaveLength(1);
  });
  it('takes over when the other phone is put away or goes quiet', async () => {
    const { sam, riley } = await pair();
    sam.do('feed'); await settle();
    expect(riley.link.running()).toBe(false);
    await Promise.all([sam.link.rest(), settle()]); await settle();
    expect([riley.peers, riley.link.running()]).toEqual([0, true]);
    riley.do('burp'); await settle();
    sam.link.start(); await settle();
    expect(sam.save.actionRecords).toHaveLength(2);
    expect(sam.alone).toBe(false);
  });
  it('tells the second phone at once what the first worked out', async () => {
    const { sam, riley } = await pair();
    await Promise.all([sam.link.rest(), riley.link.rest(), settle()]);
    sam.save = later({ ...sam.save, babyState: { ...sam.save.babyState!, hunger: 12 } }, 5 * 3_600_000);
    sam.link.start(); riley.link.start(); await settle(); await settle();
    expect(riley.save.babyState!.hunger).toBe(12);
    expect(riley.save.settings.simulatedTimeMs).toBe(T0 + 5 * 3_600_000);
    expect([sam.link.running(), riley.link.running()]).toEqual([true, false]);
  });
  it('catches up even if the app closed before saving what it had just been told', async () => {
    const { secret, wire, sam, riley } = await pair();
    const before = riley.save;
    sam.do('feed'); await settle();
    const { v, base } = riley;
    await Promise.all([riley.link.rest(), settle()]);
    const again = new Phone(before, secret, wire, v); void base;
    again.link.start(); await settle();
    expect(again.save.actionRecords).toHaveLength(1);
  });
  it('carries on without a connection, and nothing is lost or doubled when it returns', async () => {
    const { wire, sam, riley } = await pair();
    wire.up = false; wire.wires.at(-1).cut(); await settle();
    expect(riley.status).toBe('off');
    riley.do('change_diaper'); sam.do('feed'); await settle(3000);
    wire.up = true; riley.link.hurry(); await settle(200); await settle(200);
    expect(riley.status).toBe('on');
    for (const p of [sam, riley]) expect(p.save.actionRecords.map(r => r.actionType).sort()).toEqual(['change_diaper', 'feed']);
    expect(sam.save.babyState).toEqual(riley.save.babyState);
  });
  it('knows its own change arrived even if the answer was lost', async () => {
    const { wire, riley, sam } = await pair();
    const cable = wire.wires.at(-1), hear = cable.onmessage;
    cable.onmessage = null; riley.do('feed'); await settle(); void hear;
    cable.cut(); await settle(1500); await settle(200);
    expect(riley.status).toBe('on');
    expect(sam.save.actionRecords).toHaveLength(1);
    expect(riley.save.actionRecords).toHaveLength(1);
    expect(riley.save.dayLogs[0].feeds).toBe(1);
  });
  it('stops for both, and leaves nothing behind', async () => {
    const { secret, wire, sam, riley } = await pair();
    expect(sam.link.end()).toBe(true); await settle(600);
    expect(riley.status).toBe('ended');
    expect(riley.save.baby).toBeTruthy();
    expect([wire.store.size, wire.alarm]).toEqual([0, null]);
    expect((await Promise.all([peek(secret, 'wss://x', wire.dial), settle()]))[0]).toBeNull();
  });
  it('turns away strangers, nonsense and anything too big', async () => {
    const { wire, sam } = await pair();
    const before = wire.store.get('v');
    const stranger: any = wire.dial(); const heard: string[] = []; stranger.onmessage = (e: any) => heard.push(e.data); await settle();
    stranger.send(JSON.stringify({ t: 'put', id: 'x', v: before, body: 'hi' })); await settle();
    const second: any = wire.dial(); second.onmessage = (e: any) => heard.push(e.data); await settle();
    second.send(JSON.stringify({ t: 'hi', pass: 'wrong' })); await settle();
    const third: any = wire.dial(); third.onmessage = (e: any) => heard.push(e.data); await settle();
    for (const junk of ['{', 'null', '[]', '7', JSON.stringify({ t: 'hi', pass: {} })]) { third.send(junk); await settle(5); }
    expect(heard.join()).not.toContain('body');
    expect(wire.store.get('v')).toBe(before);
    expect(sam.peers).toBe(1);
  });
  it('is deleted after half a year untouched, and not before', async () => {
    const { wire } = await pair();
    vi.setSystemTime(T0 + 100 * 864e5); wire.store.set('seen', T0 + 50 * 864e5); await wire.room.alarm();
    expect(wire.store.size).toBeGreaterThan(0);
    expect(wire.alarm).toBe(T0 + 230 * 864e5);
    vi.setSystemTime(T0 + 231 * 864e5); await wire.room.alarm();
    expect(wire.store.size).toBe(0);
  });
});
