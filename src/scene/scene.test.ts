import { describe, expect, it } from 'vitest';
import { Baby } from '../types';
import { createMockBaby, createMockParents, createMockSettings, createMockState } from '../simulation/testUtils';
import { INITIAL_MILESTONES } from '../simulation/initialData';
import { emptyDayLog } from '../simulation/dayLog';
import { discoveries } from '../simulation/discoveries';
import { nextLookIn } from '../simulation/lookIn';
import { HAIR_COLOUR_KEYS, HAIR_STYLE_KEYS, OUTFIT_KEYS, SKIN_KEYS, appearanceOf, randomAppearance } from './appearance';
import { cueSentences, readCues } from './cues';
import { collected, keepsakes } from './keepsakes';

const T = 1700000000000;

describe('appearance', () => {
  it('always gives a valid look, at both ends of the random range', () => {
    for (const r of [0, 0.5, 0.999999, 1]) {
      const a = randomAppearance(() => r);
      expect(SKIN_KEYS).toContain(a.skin);
      expect(HAIR_STYLE_KEYS).toContain(a.hair);
      expect(HAIR_COLOUR_KEYS).toContain(a.hairColour);
      expect(OUTFIT_KEYS).toContain(a.outfit);
    }
  });
  it('gives babies from older saves a look that never changes', () => {
    const old = { id: 'baby_1700000000000' } as Baby;
    expect(appearanceOf(old)).toEqual(appearanceOf({ ...old }));
    const looks = new Set(Array.from({ length: 40 }, (_, i) => JSON.stringify(appearanceOf({ id: `baby_${T + i}` }))));
    expect(looks.size).toBeGreaterThan(15);
  });
  it('keeps the look that was chosen', () => {
    const appearance = { skin: 'cocoa', hair: 'curls', hairColour: 'black', outfit: 'sky' } as const;
    expect(appearanceOf({ id: 'x', appearance })).toEqual(appearance);
  });
});

describe('cues', () => {
  it('shows what can be seen, and never names the need', () => {
    const c = readCues(createMockState({ hunger: 80, gasDiscomfort: 60, diaperSoiled: 90, sleepiness: 90, healthState: 'sniffles', healthUntil: T + 1 }), T);
    const words = cueSentences(c).join(' ').toLowerCase();
    expect(cueSentences(c)).toHaveLength(5);
    expect(words).not.toMatch(/hungry|tired|sleepy|wind|gas|feed|burp|change/);
  });
  it('is quiet for a settled baby, and hides awake signs during sleep', () => {
    expect(cueSentences(readCues(createMockState(), new Date(2026, 3, 8, 13).getTime()))).toEqual([]);
    expect(cueSentences(readCues(createMockState({ isSleeping: true, hunger: 90, sleepiness: 90, gasDiscomfort: 90 }), T))).toEqual([]);
  });
});

describe('keepsakes', () => {
  it('starts with an empty wall', () => {
    expect(collected(keepsakes(createMockBaby(), [], INITIAL_MILESTONES))).toEqual([]);
  });
  it('dates each first by the day it happened, oldest first', () => {
    const baby = createMockBaby();
    const logs = [{ ...emptyDayLog(0), feeds: 2 }, { ...emptyDayLog(2), feeds: 5, nightWakings: 1 }];
    const milestones = INITIAL_MILESTONES.map((m, i) => (i === 0 ? { ...m, unlocked: true, unlockedAtTimestamp: baby.birthTimestamp + 86_400_000 * 1.5 } : m));
    expect(collected(keepsakes(baby, logs, milestones)).map(k => [k.id, k.day])).toEqual([['first_feed', 0], [INITIAL_MILESTONES[0].id, 1], ['first_night', 2]]);
  });
  it('has a unique id for every picture', () => {
    const ids = keepsakes(createMockBaby(), [], INITIAL_MILESTONES).map(k => k.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('discoveries', () => {
  it('reveals nothing before there is anything to go on', () => {
    expect(discoveries(createMockBaby(), []).every(d => d.finding === null && d.progress === 0)).toBe(true);
  });
  it('reveals each trait once the recorded care could have shown it', () => {
    const logs = Array.from({ length: 7 }, (_, i) => ({ ...emptyDayLog(i), feeds: 8, userActions: 10, cryingMinutes: 20, sleepMinutes: 900, nightWakings: 2 }));
    expect(discoveries(createMockBaby(), logs).every(d => typeof d.finding === 'string' && d.finding.length > 10)).toBe(true);
    const appetite = discoveries(createMockBaby(), [{ ...emptyDayLog(0), feeds: 4 }]).find(d => d.id === 'appetite')!;
    expect(appetite.finding).toBeNull();
    expect(appetite.progress).toBe(0.5);
  });
});

describe('when to look in again', () => {
  const ask = (s = {}) => nextLookIn(createMockBaby(), createMockState(s), createMockParents(), 'parent_1', createMockSettings());
  it('says nothing when someone is needed now', () => {
    expect(ask({ hunger: 85 })).toBeNull();
  });
  it('gives a time within eight hours for a settled baby, and changes nothing', () => {
    const state = createMockState(), settings = createMockSettings(), copy = structuredClone({ state, settings });
    const at = nextLookIn(createMockBaby(), state, createMockParents(), 'parent_1', settings)!;
    expect(at).toBeGreaterThan(settings.simulatedTimeMs);
    expect(at).toBeLessThanOrEqual(settings.simulatedTimeMs + 8 * 3_600_000);
    expect({ state, settings }).toEqual(copy);
  });
});
