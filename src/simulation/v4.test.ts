/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { CareActionRecord, SimulationSettings } from '../types';
import { MOMENTS, nextMoment, WHEN } from '../content/moments';
import { siblingSays } from '../content/sibling';
import { cueSentences, readCues } from '../scene/cues';
import { reminderFile } from '../utils/reminder';
import { runAwayCatchup } from './autopilot';
import { realDaysUntilAge, DEFAULT_COMPRESSION_SCHEDULE, estimateRealDays } from './clock';
import { getDevelopmentalStage, SimulationEngine } from './engine';
import { firstDay } from './firstDay';
import { INITIAL_MILESTONES } from './initialData';
import { notNow } from './pacing';
import { isNightAt, keptAwakeBy, moodOf, TIRED } from './sleep';
import { createMockBaby, createMockParents, createMockSettings, createMockState, createMockUserProfile } from './testUtils';

const at = (hour: number) => new Date(2026, 3, 8, hour, 0, 0).getTime();
const HOUR = 3_600_000;
/** The same numbers every run, so a failure can be found again. */
const dice = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const parents = createMockParents();
const act = (type: string, state: ReturnType<typeof createMockState>, hour: number, params: object = {}, age = 20) =>
  SimulationEngine.applyAction(type, createMockBaby({ developmentalAgeDays: age, birthTimestamp: at(0) - 5 * 24 * HOUR }), state, parents, 'parent_1', createMockSettings({ simulatedTimeMs: at(hour) }), params);
const fresh = (hour: number) => ({ lastFedTimestamp: at(hour), lastDiaperTimestamp: at(hour), lastBurpedTimestamp: at(hour), lastSootherTimestamp: at(hour) - 2 * HOUR });
afterEach(() => { vi.restoreAllMocks(); });

const SAYS_ASLEEP = /drifted off|still asleep|slept on|slept through|sleeps on|is asleep|is fast asleep|slept the whole way|nodded off/;
const SAYS_AWAKE = /wide awake|eyes opened|out of the cot again|out they come|eyes flew open|grizzl|They're awake|looked round for you|won't settle|too upset|rubbing eyes|calm and alert/;

describe('what it says, what it shows and what is true', () => {
  it('agree after every kind of care, in every kind of state', () => {
    const rnd = dice(7);
    vi.spyOn(Math, 'random').mockImplementation(rnd);
    const kinds: [string, object][] = [['put_to_sleep', {}], ['put_to_sleep', { fromArms: true }], ['cuddle', {}], ['cuddle', { brief: true }], ['feed', { amountMl: 90 }], ['burp', {}], ['change_diaper', {}], ['bathe', {}],
      ['tummy_time', {}], ['outing', { seen: [] }], ['observe', {}], ['play', { game: 'faces', rounds: 3 }], ['feed_solids', { foodId: 'carrot', foodType: 'carrot' }]];
    for (let i = 0; i < 6000; i++) {
      const [type, params] = kinds[i % kinds.length], hour = Math.floor(rnd() * 24), age = [5, 70, 150, 220, 320][i % 5];
      const isSleeping = rnd() < 0.4;
      if (type === 'play' && isSleeping) continue; // never offered
      const base = createMockState({
        ...fresh(hour), hunger: rnd() * 100, sleepiness: rnd() * 100, gasDiscomfort: rnd() < 0.5 ? 0 : rnd() * 100, isSleeping, sleepMinutesElapsed: isSleeping ? rnd() * 40 : 0,
        ...(rnd() < 0.5 ? {} : rnd() < 0.5 ? { diaperType: 'wet' as const, diaperSoiled: 55 } : { diaperType: 'dirty' as const, diaperSoiled: 85 }),
      });
      // One second of life first, so that comfort and mood are true to the needs
      const s = createMockSettings({ simulatedTimeMs: at(hour) }), baby = createMockBaby({ developmentalAgeDays: age, birthTimestamp: at(0) - 5 * 24 * HOUR });
      const before = SimulationEngine.tick(baby, base, parents, 'parent_1', s, 1000, [], INITIAL_MILESTONES).nextState;
      const r = SimulationEngine.applyAction(type, baby, before, parents, 'parent_1', s, params), after = r.nextState, said = `${type} ${JSON.stringify(params)}: ${r.feedbackMessage}`;
      if (SAYS_ASLEEP.test(r.feedbackMessage)) expect(after.isSleeping, said).toBe(true);
      if (SAYS_AWAKE.test(r.feedbackMessage)) expect(after.isSleeping, said).toBe(false);
      expect(after.mood.startsWith('sleeping'), said).toBe(after.isSleeping);
      expect(after.mood, said).toBe(moodOf(after, getDevelopmentalStage(age), isNightAt(at(hour))));
      // Whoever falls asleep stays asleep long enough to mean it
      if (!before.isSleeping && after.isSleeping) {
        const later = SimulationEngine.tick(baby, after, parents, 'parent_1', s, 5 * 60_000, [], INITIAL_MILESTONES).nextState;
        expect(later.isSleeping, said).toBe(true);
      }
    }
  });
  it('a refusal always has a sign you can see', () => {
    const rnd = dice(11);
    for (let i = 0; i < 2000; i++) {
      const hour = Math.floor(rnd() * 24), s = createMockState({ hunger: rnd() * 100, sleepiness: rnd() * 100, gasDiscomfort: rnd() * 100, diaperType: rnd() < 0.5 ? 'clean' : 'dirty' });
      if (s.diaperType === 'dirty') s.diaperSoiled = 85;
      const c = readCues(s, at(hour)), why = keptAwakeBy(s, isNightAt(at(hour)), 'cot');
      if (why === 'hunger') expect(c.rooting).toBe(true);
      if (why === 'wind') expect(c.kneesUp).toBe(true);
      if (why === 'nappy') expect(c.heavyNappy).toBe(true);
      if (why === 'awake') expect(c.rubbingEyes).toBe(false);
      if (!why) expect(c.rubbingEyes).toBe(true);
      if (why === 'hunger') expect(cueSentences(c)[0]).toMatch(/mouth open/);
    }
  });
});

describe('bedtime', () => {
  const tired = (o = {}) => createMockState({ ...fresh(14), sleepiness: 70, hunger: 10, comfort: 95, ...o });
  it('a sleeping baby is left alone, or moved from your arms and really wakes when it says so', () => {
    expect(act('put_to_sleep', tired({ isSleeping: true }), 14).feedbackMessage).toMatch(/asleep in the cot already/);
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const woke = act('put_to_sleep', tired({ isSleeping: true }), 14, { fromArms: true });
    expect(woke.nextState).toMatchObject({ isSleeping: false, mood: 'fussy' });
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    expect(act('put_to_sleep', tired({ isSleeping: true }), 14, { fromArms: true }).nextState.isSleeping).toBe(true);
  });
  it('waiting until they are heavy makes the move much safer', () => {
    const wakes = (minutes: number) => { vi.spyOn(Math, 'random').mockImplementation(dice(3)); let n = 0; for (let i = 0; i < 1000; i++) if (!act('put_to_sleep', tired({ isSleeping: true, sleepMinutesElapsed: minutes }), 14, { fromArms: true }).nextState.isSleeping) n++; return n / 1000; };
    expect(wakes(0)).toBeGreaterThan(0.25); expect(wakes(2)).toBeLessThan(0.15);
  });
  it('trying the cot again straight after a failure does not work, but holding them does', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const failed = act('put_to_sleep', tired(), 14);
    expect(failed.nextState).toMatchObject({ isSleeping: false, mood: 'fussy' });
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const again = act('put_to_sleep', failed.nextState, 14);
    expect(again.feedbackMessage).toMatch(/want holding first/); expect(again.nextState.isSleeping).toBe(false);
    expect(act('cuddle', failed.nextState, 14).nextState.isSleeping).toBe(true);
  });
  it('gives the reason: hungry, windy, dirty, upset, or not tired and for how long', () => {
    const say = (o: object) => act('put_to_sleep', tired(o), 14).feedbackMessage;
    expect(say({ hunger: 70 })).toMatch(/root/); expect(say({ gasDiscomfort: 60 })).toMatch(/legs up/); expect(say({ diaperType: 'dirty', diaperSoiled: 85 })).toMatch(/nappy/);
    expect(say({ comfort: 20 })).toMatch(/holding first/); expect(say({ sleepiness: 32 })).toMatch(/Not tired enough yet. Maybe in about \d+ minutes/);
  });
  it('at night a rested baby who has been seen to can be settled again', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    for (const age of [5, 70, 150, 220, 320]) {
      const s = createMockState({ ...fresh(3), sleepiness: 0, hunger: 0, comfort: 95 });
      expect(act('cuddle', s, 3, {}, age).nextState.isSleeping).toBe(true);
      expect(act('put_to_sleep', s, 3, {}, age).nextState.isSleeping).toBe(true);
      expect(act('put_to_sleep', s, 12, {}, age).nextState.isSleeping).toBe(false);
    }
  });
  it('a worn-out baby with nothing else wrong gives in by day', () => {
    vi.spyOn(Math, 'random').mockImplementation(dice(5));
    let asleep = 0;
    for (let i = 0; i < 40; i++) {
      let s = createMockState({ ...fresh(12), sleepiness: 90, hunger: 0 });
      for (let m = 0; m < 80 && !s.isSleeping; m += 5) s = SimulationEngine.tick(createMockBaby({ developmentalAgeDays: 90 }), s, parents, 'parent_1', createMockSettings({ simulatedTimeMs: at(12) + m * 60_000 }), 5 * 60_000, [], INITIAL_MILESTONES).nextState;
      if (s.isSleeping) asleep++;
    }
    expect(asleep).toBeGreaterThan(25);
  });
});

describe('the time of day', () => {
  it('no life moment turns up at an hour, or beside a baby, that contradicts it', () => {
    const solo = parents.slice(0, 1);
    for (const id of Object.keys(WHEN)) expect(MOMENTS.some(m => m.id === id), id).toBe(true);
    const only = (id: string, hour: number, asleep: boolean) => {
      const m = MOMENTS.find(x => x.id === id)!;
      const moments = Object.fromEntries(MOMENTS.filter(x => x.id !== id).map(x => [x.id, x.id === m.follows?.id ? m.follows.choice?.[0] ?? 'x' : 'x']));
      return nextMoment(createMockBaby({ developmentalAgeDays: m.from + 1, sibling: { name: 'Ada', temperament: 'easygoing', sex: 'girl' } as never, life: { moments, foods: {}, seen: [], outings: 0, games: {} } }), m.home === 'one' ? solo : parents, at(hour), asleep)?.id;
    };
    expect(only('sunrise', 14, false)).toBeUndefined(); expect(only('sunrise', 6, false)).toBe('sunrise');
    expect(only('shower', 14, false)).toBeUndefined(); expect(only('shower', 14, true)).toBe('shower');
    expect(only('visitors', 3, false)).toBeUndefined(); expect(only('score', 3, false)).toBe('score'); expect(only('sib_rules', 12, false)).toBeUndefined();
  });
  it('an older child never says the baby is asleep when they are not', () => {
    for (let i = 0; i < 12; i++) for (const age of [0, 100, 300]) expect(siblingSays('Ada', 'Mia', age, i, false)).not.toMatch(/sleeping/);
  });
  it('extras wait their turn, and what a baby needs never does', () => {
    const rec = (actionType: string, ago: number): CareActionRecord => ({ id: 'x', actionType: actionType as never, timestamp: at(12) - ago, performedByParentId: 'parent_1', source: 'user', details: '', effectiveness: 'excellent', deltaSummary: {} });
    const ask = (kind: string, records: CareActionRecord[], state = createMockState(), now = at(12), parentId = 'parent_1') => notNow(kind, { baby: createMockBaby(), state, records, now, parentId });
    expect(ask('bathe', [rec('bathe', HOUR)])).toMatch(/still clean/); expect(ask('bathe', [rec('bathe', 7 * HOUR)])).toBeNull();
    expect(ask('parent_break', [rec('parent_break', HOUR / 2)])).toMatch(/hour/); expect(ask('parent_break', [rec('parent_break', HOUR / 2)], undefined, undefined, 'parent_2')).toBeNull();
    expect(ask('feed_solids', [], undefined, at(3))).toMatch(/night/);
    for (const kind of ['feed', 'burp', 'change_diaper', 'cuddle']) expect(ask(kind, [rec(kind, 1000)], createMockState({ isSleeping: true }), at(3))).toBeNull();
  });
  it('coming back says how long it really was, and only what was really done', () => {
    const back = (hours: number) => runAwayCatchup({ baby: createMockBaby({ developmentalAgeDays: 100 }), babyState: createMockState({ ...fresh(0), hunger: 0, sleepiness: 0 }), parents, userProfile: null, events: [], actionRecords: [], milestones: INITIAL_MILESTONES, dayLogs: [],
      settings: { ...createMockSettings({ simulatedTimeMs: at(12) }), awayAutopilotEnabled: true, awayCatchupMaxSimHours: 24, lastRealTimestampMs: at(12) } as SimulationSettings }, at(12) + hours * HOUR).events.find(e => e.type === 'away_summary')!.description;
    expect(back(0.5)).toMatch(/^30 minutes passed\. .* kept an eye on Leo\./); expect(back(30)).toMatch(/^30 hours passed\. Only the last day/); expect(back(47)).toMatch(/^47 hours/); expect(back(72)).toMatch(/^About 3 days/);
    for (const h of [0.5, 1, 12, 30]) expect(back(h)).not.toMatch(/\b0 /);
  });
});

describe('the first day, and coming back', () => {
  const baby = createMockBaby({ birthTimestamp: at(12) });
  it('only suggests what makes sense for the baby now, and ends with the day', () => {
    const rnd = dice(9);
    for (let i = 0; i < 1000; i++) {
      const s = createMockState({ hunger: rnd() * 100, sleepiness: rnd() * 100, gasDiscomfort: rnd() * 60, isSleeping: rnd() < 0.4 });
      const next = firstDay(baby, s, [], at(13), false)!.next;
      if (s.isSleeping) expect(['page', 'room']).toContain(next!.kind); else if (next) expect(['page', 'room']).not.toContain(next.kind);
      if (next?.kind === 'cuddle') expect(s.sleepiness).toBeGreaterThanOrEqual(TIRED);
    }
    expect(firstDay(baby, createMockState(), [], at(12) + 25 * HOUR, false)).toBeNull();
  });
  it('makes a calendar entry that a calendar can read', () => {
    const f = reminderFile('Zoë, the; long-named one with rather a lot to say for herself', Date.UTC(2026, 3, 8, 14, 10), Date.UTC(2026, 3, 8, 13), 'https://example.org/');
    expect(f).toContain('DTSTART:20260408T141000Z\r\n'); expect(f.replace(/\r\n /g, '')).toContain('SUMMARY:Look in on Zoë\\, the\\; long-named');
    for (const line of f.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  });
  it('knows roughly how long until the next chapter', () => {
    expect(realDaysUntilAge(0, 7, DEFAULT_COMPRESSION_SCHEDULE)).toBe(3.5); expect(realDaysUntilAge(100, 50)).toBe(0);
    expect(Math.round(realDaysUntilAge(0, 365))).toBe(estimateRealDays(DEFAULT_COMPRESSION_SCHEDULE));
  });
});

describe('handing the baby back', () => {
  const back = (i: number, hours: number, ageDays: number, state = {}) => {
    const T = Date.UTC(2027, 5, 1) + i * 6.1 * 36e5;
    return runAwayCatchup({
      baby: createMockBaby({ birthTimestamp: T - ageDays * 864e5, developmentalAgeDays: ageDays }), babyState: createMockState({ hunger: 20, lastFedTimestamp: T - 3e6, ...state }),
      parents: createMockParents(), userProfile: createMockUserProfile(), settings: createMockSettings({ simulatedTimeMs: T, lastRealTimestampMs: T }),
      actionRecords: [], events: [], milestones: INITIAL_MILESTONES, dayLogs: []
    }, T + hours * 36e5);
  };
  it('never hands over a meltdown, but still leaves something to work out', () => {
    vi.spyOn(Math, 'random').mockImplementation(dice(7));
    let needs = 0, all = 0;
    for (const age of [2, 45, 120, 240]) for (const hours of [1.5, 3, 9, 14]) for (let i = 0; i < 25; i++) {
      const { babyState: s, actionRecords } = back(i, hours, age);
      const when = (type: string) => actionRecords.filter(r => r.actionType === type).map(r => r.timestamp);
      const bottles = when('feed'), cuddles = when('cuddle');
      expect(bottles.every((t, j) => j === 0 || bottles[j - 1] - t >= 30 * 60_000)).toBe(true);
      expect(new Set(cuddles).size).toBe(cuddles.length);
      expect(s.mood).not.toBe('inconsolable');
      all++; if (s.mood === 'fussy' || s.mood === 'active_crying' || s.mood === 'drowsy' || s.hunger > 55 || s.diaperSoiled > 50) needs++;
    }
    expect(needs / all).toBeGreaterThan(0.35);
  });
  it('does nothing for a baby you only looked away from', () => {
    const upset = { hunger: 98, sleepiness: 95, diaperSoiled: 85, diaperType: 'dirty' as const, mood: 'inconsolable' as const, comfort: 0 };
    const r = back(1, 0.05, 20, upset);
    expect(r.babyState.mood).toBe('inconsolable');
    expect(r.actionRecords).toHaveLength(0);
  });
});
