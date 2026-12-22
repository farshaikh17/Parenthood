/** @license SPDX-License-Identifier: Apache-2.0 */
import { describe, expect, it } from 'vitest';
import { decodeBackup, encodeBackup } from '../backup/backup';
import { contextFor, liveMoment, MOMENTS, nextMoment } from '../content/moments';
import { PLACES, souvenirs, SOUVENIRS } from '../content/outings';
import { siblingSays } from '../content/sibling';
import { isSouthern, seasonAt, weatherAt } from '../scene/outside';
import { HANGS, inLight, mix, PLAIN_ROOM, roomOf, RUGS, WALLS } from '../scene/roomStyle';
import { advanceDevelopmentalAge, DEFAULT_COMPRESSION_SCHEDULE } from './clock';
import { SimulationEngine } from './engine';
import { INITIAL_MILESTONES } from './initialData';
import { buildLetter } from './letter';
import { lifeOf } from './life';
import type { AppSavedData } from './storage';
import { createMockBaby, createMockParents, createMockSettings, createMockState, createMockUserProfile } from './testUtils';
import type { Baby, RoomStyle } from '../types';

const START = 1_700_000_000_000, HOUR = 3_600_000;
const sibling = { name: 'Ada', look: { skin: 'honey', hair: 'curls', hairColour: 'brown', outfit: 'leaf' } as const };

describe('seasons', () => {
  const at = (m: number) => new Date(2026, m, 15, 12).getTime();
  it('follow the calendar, and turn over south of the equator', () => {
    expect([0, 3, 6, 9, 11].map(m => seasonAt(at(m), false))).toEqual(['winter', 'spring', 'summer', 'autumn', 'winter']);
    expect([0, 3, 6, 9, 11].map(m => seasonAt(at(m), true))).toEqual(['summer', 'autumn', 'winter', 'spring', 'summer']);
    expect(['Australia/Sydney', 'America/Sao_Paulo', 'Pacific/Auckland', 'Africa/Johannesburg'].every(z => isSouthern(z))).toBe(true);
    expect(['Europe/London', 'Asia/Kolkata', 'America/New_York', 'Pacific/Honolulu'].some(z => isSouthern(z))).toBe(false);
  });
  it('snow only falls in winter, and only where rain would have', () => {
    const hours = Array.from({ length: 900 }, (_, i) => START + i * 3 * HOUR);
    expect(hours.some(h => weatherAt(h, 'winter') === 'snow')).toBe(true);
    expect(hours.some(h => weatherAt(h, 'summer') === 'snow')).toBe(false);
    for (const h of hours) if (weatherAt(h, 'winter') === 'snow') expect(weatherAt(h, 'summer')).toBe('rain');
  });
});

describe('the room', () => {
  it('mixes colours into valid ones', () => {
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080');
    for (const c of [...Object.values(WALLS), ...Object.values(RUGS)]) for (const l of ['day', 'dawn', 'dusk', 'night'] as const) expect(inLight(c.base, l)).toMatch(/^#[0-9a-f]{6}$/);
    expect(Object.keys(HANGS)).toHaveLength(4);
  });
  it('choosing the paint paints the wall and leaves the rest', () => {
    const baby = createMockBaby({ room: { ...PLAIN_ROOM, rug: 'sea', hang: 'birds' } }), paint = MOMENTS.find(m => m.id === 'paint')!;
    expect(paint.choices.map(c => c.id).sort()).toEqual(Object.keys(WALLS).sort());
    expect(liveMoment(baby, createMockParents(), 'parent_1', paint, 'rose', START).baby.room).toEqual({ wall: 'rose', rug: 'sea', hang: 'birds' });
    expect(roomOf(createMockBaby())).toEqual(PLAIN_ROOM);
  });
  it('a place seen in full leaves something on the windowsill', () => {
    const park = PLACES.find(p => p.id === 'park')!.sights.map(s => s.id);
    expect(souvenirs(park.slice(0, 4))).toEqual([]);
    expect(souvenirs(park)).toEqual([SOUVENIRS.park.id]);
    expect(souvenirs(PLACES.flatMap(p => p.sights.map(s => s.id)))).toHaveLength(4);
  });
});

describe('an older child', () => {
  const parents = createMockParents();
  const life = (b: Baby) => {
    let baby = b, now = START; const met: string[] = [];
    for (let h = 0; h < 75 * 24; h++) {
      now += HOUR;
      baby = { ...baby, developmentalAgeDays: advanceDevelopmentalAge(baby.developmentalAgeDays, HOUR, DEFAULT_COMPRESSION_SCHEDULE) };
      const m = nextMoment(baby, parents, now, h % 2 === 0);
      if (m) { met.push(m.id); baby = liveMoment(baby, parents, parents[0].id, m, m.choices[0].id, now).baby; }
    }
    return { met, baby };
  };
  it('brings moments of their own, and nobody else meets them', () => {
    const own = MOMENTS.filter(m => m.sibling).map(m => m.id);
    expect(own.length).toBeGreaterThanOrEqual(9);
    const first = life(createMockBaby({ developmentalAgeDays: 0 })), second = life(createMockBaby({ developmentalAgeDays: 0, sibling }));
    expect(first.met.filter(id => own.includes(id))).toEqual([]);
    expect(own.filter(id => !second.met.includes(id))).toEqual([]);
  });
  it('is named in every one of their moments, and in the letter', () => {
    const baby = createMockBaby({ name: 'Mia', developmentalAgeDays: 365, sibling });
    for (const m of MOMENTS) { const c = contextFor(baby, m.home === 'one' ? parents.slice(0, 1) : parents, parents[0].id); for (const t of [m.text(c), ...m.choices.map(x => x.after(c))]) expect(t, m.id).not.toMatch(/undefined|null|\bthe the\b/); if (m.sibling && m.id !== 'sib_car') expect(m.text(c), m.id).toContain('Ada'); }
    const text = buildLetter({ ...baby, life: { ...lifeOf(baby), moments: { sib_meet: 'home', sib_rules: 'listen', paint: 'sun', keys: 'give', sunrise: 'look' } } }, parents, [], INITIAL_MILESTONES, []).join(' ');
    expect(text).toMatch(/Ada asked when you were going home/); expect(text).toMatch(/if you were ever scared/); expect(text).toMatch(/walls were yellow and your favourite toy was a wooden spoon/);
    expect(buildLetter(createMockBaby(), parents, [], INITIAL_MILESTONES, []).join(' ')).not.toMatch(/never the only one|undefined/);
  });
  it('always has something to say', () => { for (const age of [0, 100, 300]) for (let i = 0; i < 9; i++) expect(siblingSays('Ada', 'Mia', age, i, i % 2 === 0)).toMatch(/Ada|Mia/); expect(siblingSays('Ada', 'Mia', 0, 4, true)).toBe(siblingSays('Ada', 'Mia', 0, 0, true)); });
  it('and the room survive the engine and a backup, and bad ones are refused', () => {
    const room: RoomStyle = { wall: 'sky', rug: 'leaf', hang: 'stars' }, baby = createMockBaby({ birthTimestamp: START - 1000, sibling, room });
    const settings = createMockSettings({ simulatedTimeMs: START, lastRealTimestampMs: START, compressionSchedule: DEFAULT_COMPRESSION_SCHEDULE });
    expect(SimulationEngine.tick(baby, createMockState(), parents, 'parent_1', settings, 60, [], INITIAL_MILESTONES).nextBaby).toMatchObject({ sibling, room });
    expect(SimulationEngine.applyAction('cuddle', baby, createMockState(), parents, 'parent_1', settings).nextBaby).toMatchObject({ sibling, room });
    const data: AppSavedData = { userProfile: createMockUserProfile(), baby, babyState: createMockState(), parents, settings, actionRecords: [], events: [], journalEntries: [], milestones: INITIAL_MILESTONES, dayLogs: [] };
    const raw = encodeBackup(data);
    expect(decodeBackup(raw).baby).toMatchObject({ sibling, room });
    expect(() => decodeBackup(raw.replace('"wall":"sky"', '"wall":"url(x)"'))).toThrow();
    expect(() => decodeBackup(raw.replace('"hair":"curls"', '"hair":"toString"'))).toThrow();
  });
});
