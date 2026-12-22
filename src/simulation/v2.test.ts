/** @license SPDX-License-Identifier: Apache-2.0 */
import { describe, expect, it } from 'vitest';
import { decodeBackup, encodeBackup } from '../backup/backup';
import { FOODS, tasteFood, verdict } from '../content/foods';
import { contextFor, liveMoment, MOMENTS, nextMoment } from '../content/moments';
import { ALL_SIGHTS, PLACES } from '../content/outings';
import { MILESTONE_NOTES } from '../content/copy';
import { patience } from '../components/PlayScene';
import { advanceDevelopmentalAge, DEFAULT_COMPRESSION_SCHEDULE, extendSchedule, JOURNEY_END_AGE_DAYS } from './clock';
import { getDevelopmentalStage, SimulationEngine, walkingAge } from './engine';
import { INITIAL_MILESTONES } from './initialData';
import { buildLetter } from './letter';
import { lifeOf } from './life';
import { isLifeNote, isPictureNote, withLifeNote } from './notes';
import { isShelfBook, makeBook, MAX_SHELF, readShelf, SHELF_KEY, withBooks, writeShelf, type ShelfBook } from './shelf';
import type { AppSavedData } from './storage';
import { createMockBaby, createMockParents, createMockSettings, createMockState, createMockUserProfile } from './testUtils';
import { emptyDayLog } from './dayLog';
import type { Baby } from '../types';

const DAY = 86_400_000, START = 1_700_000_000_000, HOUR = 3_600_000;
const OLD_SCHEDULE = DEFAULT_COMPRESSION_SCHEDULE.filter(r => r.untilAgeDays <= 182);
const save = (over: Partial<AppSavedData> = {}): AppSavedData => ({
  userProfile: createMockUserProfile(), baby: createMockBaby({ birthTimestamp: START - 50 * DAY }), babyState: createMockState(), parents: createMockParents(),
  settings: createMockSettings({ simulatedTimeMs: START, lastRealTimestampMs: START, compressionSchedule: DEFAULT_COMPRESSION_SCHEDULE }),
  actionRecords: [], events: [], journalEntries: [], milestones: INITIAL_MILESTONES, dayLogs: [], ...over,
});

describe('a journey begun before 2.0', () => {
  it('gains the rest of the year and keeps what had happened', () => {
    const old = INITIAL_MILESTONES.slice(0, 11).map((m, i) => (i === 0 ? { ...m, unlocked: true, unlockedAtTimestamp: START } : m));
    const opened = decodeBackup(encodeBackup(save({ milestones: old, settings: createMockSettings({ simulatedTimeMs: START, compressionSchedule: OLD_SCHEDULE }) })));
    expect(opened.milestones).toHaveLength(INITIAL_MILESTONES.length);
    expect(opened.milestones[0].unlocked).toBe(true);
    expect(opened.settings.compressionSchedule).toEqual(DEFAULT_COMPRESSION_SCHEDULE);
  });
  it('carries on growing past where it used to stop', () => {
    expect(advanceDevelopmentalAge(212, DAY, extendSchedule(OLD_SCHEDULE))).toBe(218);
    expect(extendSchedule(DEFAULT_COMPRESSION_SCHEDULE)).toBe(DEFAULT_COMPRESSION_SCHEDULE);
  });
});

describe('the second half of the year', () => {
  it('grows at a believable rate', () => {
    const at = (age: number) => SimulationEngine.tick(createMockBaby({ developmentalAgeDays: age }), createMockState(), createMockParents(), 'parent_1', createMockSettings({ compressionSchedule: DEFAULT_COMPRESSION_SCHEDULE }), 1000, [], INITIAL_MILESTONES).nextBaby;
    const birth = createMockBaby(), one = at(365), half = at(182);
    expect(one.currentWeightGrams - birth.birthWeightGrams).toBeGreaterThan(5200);
    expect(one.currentWeightGrams - birth.birthWeightGrams).toBeLessThan(6800);
    expect(one.currentLengthCm - half.currentLengthCm).toBeGreaterThan(6);
    expect([0, 100, 181, 182, 274, 365].map(getDevelopmentalStage)).toEqual(['newborn', 'social_infant', 'infant_4_6mo', 'sitter', 'mover', 'mover']);
  });
  it('every baby walks before the simulation stops ageing them, some after their birthday', () => {
    const ages = Array.from({ length: 200 }, (_, i) => walkingAge(i * 7919));
    expect(Math.max(...ages)).toBeLessThanOrEqual(JOURNEY_END_AGE_DAYS + 30);
    expect(ages.some(a => a > JOURNEY_END_AGE_DAYS)).toBe(true);
    expect(ages.some(a => a < JOURNEY_END_AGE_DAYS)).toBe(true);
  });
  it('every first comes with a plain note', () => INITIAL_MILESTONES.forEach(m => expect(MILESTONE_NOTES[m.id], m.id).toBeTruthy()));
});

describe('life moments', () => {
  const parents = createMockParents();
  it('all read properly for every baby and home, with real choices', () => {
    expect(new Set(MOMENTS.map(m => m.id)).size).toBe(MOMENTS.length);
    for (const m of MOMENTS) {
      expect(m.choices.length, m.id).toBeGreaterThanOrEqual(2);
      const c = contextFor(createMockBaby({ name: 'Mia' }), m.home === 'one' ? parents.slice(0, 1) : parents, parents[0].id);
      for (const t of [m.text(c), ...m.choices.map(x => x.after(c))]) expect(t, m.id).not.toMatch(/undefined|null|\bthe the\b/);
      if (!m.home) for (const t of [m.text({ ...c, other: null }), ...m.choices.map(x => x.after({ ...c, other: null }))]) expect(t, m.id).not.toMatch(/undefined|null/);
    }
  });
  it('one at a time, never twice, and only those that fit', () => {
    let baby: Baby = createMockBaby({ developmentalAgeDays: 0 }), now = START;
    const solo = parents.slice(0, 1), met = new Set<string>();
    for (let h = 0; h < 80 * 24; h++) {
      now += HOUR;
      baby = { ...baby, developmentalAgeDays: advanceDevelopmentalAge(baby.developmentalAgeDays, HOUR, DEFAULT_COMPRESSION_SCHEDULE) };
      const m = nextMoment(baby, solo, now, h % 2 === 0);
      if (!m) continue;
      expect(m.home).not.toBe('two');
      expect(lifeOf(baby).moments[m.id]).toBeUndefined();
      baby = liveMoment(baby, solo, solo[0].id, m, m.choices[0].id, now).baby;
      const soon = nextMoment(baby, solo, now + HOUR, false);
      if (!m.first) expect(soon?.first ?? !soon).toBe(true);
      met.add(m.id);
    }
    // Nothing they could meet is crowded out, and there is plenty of it
    const possible = MOMENTS.filter(m => m.home !== 'two' && !m.sibling && !m.follows?.choice).map(m => m.id);
    expect(possible.filter(id => !met.has(id))).toEqual([]);
    expect(met.size).toBeGreaterThanOrEqual(40);
  });
  it('later ones depend on what was chosen', () => {
    const at = (work: string) => nextMoment(createMockBaby({ developmentalAgeDays: 300, life: { moments: { work, reach: 'all', phrase: 'ring', toy: 'rabbit', lost: 'run', song: 'advert', hum: 'join' }, foods: {}, seen: [], outings: 0, games: {} } }), parents, new Date(2026, 3, 8, 13).getTime(), false)?.id;
    expect(at('back')).toBe('nursery');
    expect(at('home')).toBe('days');
  });
  it('is written in the diary without replacing the day', () => {
    const e = withLifeNote([], MOMENTS[0], 'Me', 'After.', 3, [], 'today');
    expect(isLifeNote(e[0])).toBe(true);
    expect(isPictureNote(e[0])).toBe(false);
  });
});

describe('food', () => {
  it('each baby has their own steady tastes, and patience wins', () => {
    const tastes = (id: string) => FOODS.map(f => verdict({ id, life: { moments: {}, foods: { [f.id]: 1 }, seen: [], outings: 0, games: {} } }, f.id)).join();
    expect(tastes('a')).toBe(tastes('a'));
    expect(new Set(['a', 'b', 'c', 'd', 'e'].map(tastes)).size).toBeGreaterThan(1);
    for (const f of FOODS) expect(['loves', 'likes']).toContain(verdict({ id: 'x', life: { moments: {}, foods: { [f.id]: 8 }, seen: [], outings: 0, games: {} } }, f.id));
    expect(FOODS.map(f => f.id).join()).not.toMatch(/honey|nut|salt/);
    expect(FOODS.every(f => f.from >= 180)).toBe(true);
  });
  it('counts a try, then waits before the next', () => {
    const s = createMockSettings({ simulatedTimeMs: START }), baby = createMockBaby({ developmentalAgeDays: 200 });
    const one = SimulationEngine.applyAction('feed_solids', baby, createMockState({ isSleeping: false }), createMockParents(), 'parent_1', s, { foodId: 'carrot', foodType: 'carrot' });
    expect(lifeOf(one.nextBaby).foods.carrot).toBe(1);
    expect(one.feedbackMessage).toBe(tasteFood(baby, 'carrot').text);
    const two = SimulationEngine.applyAction('feed_solids', one.nextBaby, one.nextState, createMockParents(), 'parent_1', s, { foodId: 'carrot', foodType: 'carrot' });
    expect(lifeOf(two.nextBaby).foods.carrot).toBe(1);
    expect(two.record.effectiveness).toBe('ineffective');
  });
});

describe('playing and going out', () => {
  const s = createMockSettings({ simulatedTimeMs: START });
  const act = (type: string, params: object, baby = createMockBaby({ birthTimestamp: START - 2 * DAY })) => SimulationEngine.applyAction(type, baby, createMockState({ isSleeping: false, comfort: 60 }), createMockParents(), 'parent_1', s, params);
  it('stopping in time feels better than carrying on', () => {
    const good = act('play', { game: 'faces', rounds: 4, over: false }), much = act('play', { game: 'faces', rounds: 8, over: true });
    expect(good.nextState.comfort).toBeGreaterThan(60);
    expect(much.nextState.comfort).toBeLessThan(60);
    expect(lifeOf(good.nextBaby).games.faces).toBe(1);
  });
  it('tired and hungry babies have less patience', () => {
    const b = createMockBaby();
    expect(patience(b, createMockState({ sleepiness: 90, hunger: 70 }))).toBeLessThan(patience(b, createMockState({ sleepiness: 5, hunger: 5 })));
    expect(patience(b, createMockState({ sleepiness: 100, hunger: 100 }))).toBeGreaterThanOrEqual(2);
  });
  it('remembers what was seen, once each', () => {
    const a = act('outing', { seen: ['duck', 'dog'] }), b = act('outing', { seen: ['duck', 'kite'] }, a.nextBaby);
    expect(lifeOf(b.nextBaby)).toMatchObject({ outings: 2, seen: ['duck', 'dog', 'kite'], firstOutingDay: 2 });
    expect(new Set(ALL_SIGHTS.map(x => x.id)).size).toBe(20);
    expect(PLACES[0].from).toBe(0);
  });
});

describe('the letter and the shelf', () => {
  const life = { moments: { looks: 'me', toy: 'whale', lost: 'run', song: 'advert', hum: 'join', score: 'laugh', birthday: 'kept' }, foods: { carrot: 1, banana: 1, egg: 1, peas: 1 }, seen: ['duck', 'bus'], outings: 2, games: { faces: 1 }, lastMomentAt: START, firstOutingDay: 4 };
  const baby = createMockBaby({ name: 'Mia', developmentalAgeDays: 365, life });
  const logs = [{ ...emptyDayLog(0), feeds: 9, diaperChanges: 7, nightWakings: 2 }];
  const book = (id = 'b1', born = START): ShelfBook => ({ ...makeBook(baby, createMockParents(), logs, INITIAL_MILESTONES, []), id, born });
  it('says only what happened', () => {
    const text = buildLetter(baby, createMockParents(), logs, INITIAL_MILESTONES, []).join(' ');
    expect(text).toMatch(/9 feeds, 7 nappies and 2 broken nights/);
    expect(text).toMatch(/whale/); expect(text).toMatch(/run after a bus/); expect(text).toMatch(/a duck/); expect(text).toMatch(/sofa advert/);
    expect(text).not.toMatch(/undefined|null/);
    const bare = buildLetter(createMockBaby({ developmentalAgeDays: 3 }), createMockParents().slice(0, 1), [], INITIAL_MILESTONES, []).join(' ');
    expect(bare).not.toMatch(/undefined|null|duck|whale|smiled|\b0 /);
  });
  it('keeps books, ignores damaged ones and never drops one quietly', () => {
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
    expect(isShelfBook(book())).toBe(true);
    writeShelf(storage, [book()]);
    expect(readShelf(storage)).toEqual([book()]);
    store.set(SHELF_KEY, JSON.stringify([book(), { id: 'x' }, { ...book('b2'), look: { ...book().look, skin: 'toString' } }]));
    expect(readShelf(storage)).toHaveLength(1);
    store.set(SHELF_KEY, '{');
    expect(readShelf(storage)).toEqual([]);
    const full = Array.from({ length: MAX_SHELF }, (_, i) => book(`f${i}`, START + i));
    expect(withBooks(full, [book('new')])).toBeNull();
    expect(withBooks(full, [book('f3', START + 3)])).toHaveLength(MAX_SHELF);
  });
  it('travels inside a backup with the life so far', () => {
    const data = save({ baby: { ...baby, birthTimestamp: START - 50 * DAY }, shelf: [book()] });
    expect(decodeBackup(encodeBackup(data))).toEqual(data);
    expect(() => decodeBackup(encodeBackup(data).replace('"outings":2', '"outings":-2'))).toThrow();
  });
});
