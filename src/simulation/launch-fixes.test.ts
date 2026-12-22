import { describe, it, expect, vi, afterEach } from 'vitest';
import { SimulationEngine, COMFORT_MODIFIER_HALF_LIFE_MINUTES } from './engine';
import { runAwayCatchup } from './autopilot';
import { accumulateAction } from './dayLog';
import { DEFAULT_COMPRESSION_SCHEDULE } from './clock';
import { INITIAL_MILESTONES } from './initialData';
import { createMockBaby, createMockParents, createMockSettings, createMockState, createMockUserProfile } from './testUtils';

afterEach(() => vi.restoreAllMocks());
const MIN = 60_000, HOUR = 3_600_000;
const BASE = new Date(2026, 0, 10, 0, 0, 0).getTime();
const NOON = BASE + 12 * HOUR;
const NIGHT = BASE + 23 * HOUR;
const settingsAt = (t: number, extra = {}) => createMockSettings({ simulatedTimeMs: t, compressionSchedule: DEFAULT_COMPRESSION_SCHEDULE, ...extra });

describe('soothing has a lasting, fading effect', () => {
  it('a cuddle still helps a minute later and fades over the next half hour', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const baby = createMockBaby({ developmentalAgeDays: 20, birthTimestamp: BASE });
    const state = createMockState({ hunger: 70, gasDiscomfort: 30, sleepiness: 10, lastFedTimestamp: NOON, lastBurpedTimestamp: NOON });
    const parents = createMockParents();
    const base = SimulationEngine.tick(baby, state, parents, 'parent_1', settingsAt(NOON), 1000, [], INITIAL_MILESTONES);
    const before = base.nextState.comfort;
    const held = SimulationEngine.applyAction('cuddle', base.nextBaby, base.nextState, base.nextParents, 'parent_1', settingsAt(NOON + 1000));
    expect(held.nextState.comfort).toBeGreaterThan(before + 20);

    const oneMinute = SimulationEngine.tick(held.nextBaby, held.nextState, held.nextParents, 'parent_1', settingsAt(NOON + 1000), MIN, [], INITIAL_MILESTONES);
    expect(oneMinute.nextState.comfort).toBeGreaterThan(before + 15);

    const later = SimulationEngine.tick(held.nextBaby, { ...held.nextState }, held.nextParents, 'parent_1', settingsAt(NOON + 1000), 6 * COMFORT_MODIFIER_HALF_LIFE_MINUTES * MIN, [], INITIAL_MILESTONES);
    expect(later.nextState.comfortModifier ?? 0).toBeLessThan(1);
  });
});

describe('parent sleep debt', () => {
  const awakeNight = (stepMs: number, steps: number) => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    let baby = createMockBaby({ developmentalAgeDays: 20, birthTimestamp: BASE });
    let parents = createMockParents();
    const state = createMockState({ hunger: 0, sleepiness: 0, lastFedTimestamp: NIGHT, lastDiaperTimestamp: NIGHT, lastBurpedTimestamp: NIGHT });
    for (let i = 0; i < steps; i++) {
      const r = SimulationEngine.tick(baby, { ...state, isSleeping: false }, parents, 'parent_1', settingsAt(NIGHT + i * stepMs), stepMs, [], INITIAL_MILESTONES);
      parents = r.nextParents; baby = r.nextBaby;
    }
    return parents[0].sleepDebtHours - createMockParents()[0].sleepDebtHours;
  };

  it('builds by about one hour per hour awake at night, whatever the tick size', () => {
    expect(awakeNight(1000, 3600)).toBeCloseTo(1, 2);
    expect(awakeNight(5 * MIN, 12)).toBeCloseTo(1, 5);
  });

  it('is paid back while the baby sleeps at night', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const baby = createMockBaby({ developmentalAgeDays: 20, birthTimestamp: BASE });
    const parents = createMockParents().map(p => ({ ...p, sleepDebtHours: 6 }));
    const state = createMockState({ hunger: 0, sleepiness: 80, isSleeping: true, lastFedTimestamp: NIGHT, lastDiaperTimestamp: NIGHT, lastBurpedTimestamp: NIGHT });
    const r = SimulationEngine.tick(baby, state, parents, 'parent_1', settingsAt(NIGHT), 2 * HOUR, [], INITIAL_MILESTONES);
    expect(r.nextParents[0].sleepDebtHours).toBeLessThan(6);
  });
});

describe('care the baby does not need is not rewarded', () => {
  const run = (action: string, overrides: object) => {
    const baby = createMockBaby({ developmentalAgeDays: 20, birthTimestamp: BASE });
    const parents = createMockParents();
    const state = createMockState(overrides);
    const r = SimulationEngine.applyAction(action, baby, state, parents, 'parent_1', settingsAt(NOON));
    return { r, parents, state };
  };

  it.each([
    ['change_diaper', { diaperType: 'clean', diaperSoiled: 0 }],
    ['feed', { hunger: 0 }],
    ['burp', { gasDiscomfort: 0 }],
  ])('%s with no need gives no stress relief, confidence or comfort', (action, overrides) => {
    const { r, parents, state } = run(action, overrides);
    expect(r.nextParents[0].stressLevel).toBe(parents[0].stressLevel);
    expect(r.nextParents[0].confidence).toBe(parents[0].confidence);
    expect(r.nextState.comfort).toBeLessThanOrEqual(state.comfort);
  });

  it('feeding a full baby never says it still seems hungry', () => {
    const { r } = run('feed', { hunger: 0 });
    expect(r.feedbackMessage).not.toMatch(/still seems hungry/i);
  });

  it('a real need is still rewarded', () => {
    const { r, parents } = run('change_diaper', { diaperType: 'dirty', diaperSoiled: 85 });
    expect(r.nextParents[0].confidence).toBeGreaterThan(parents[0].confidence);
  });
});

describe('night wakings are recorded whatever the alert setting', () => {
  it('logs a night_waking event with alerts off', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const baby = createMockBaby({ developmentalAgeDays: 20, birthTimestamp: BASE });
    const state = createMockState({ isSleeping: true, hunger: 95, sleepMinutesElapsed: 40 });
    const r = SimulationEngine.tick(baby, state, createMockParents(), 'parent_1', settingsAt(BASE + 2 * HOUR, { nighttimeAlertsEnabled: false }), MIN, [], INITIAL_MILESTONES);
    expect(r.newEvents.some(e => e.type === 'night_waking' || e.type === 'sleep_regression')).toBe(true);
  });
});

describe('away care in a two-parent home', () => {
  it('the covering partner, not the user, carries the energy cost', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.999);
    const start = BASE + 9 * HOUR;
    const input = {
      baby: createMockBaby({ birthTimestamp: start }),
      babyState: createMockState({ hunger: 10, isSleeping: true }),
      parents: createMockParents(),
      userProfile: createMockUserProfile({ householdType: 'two_parent' }),
      settings: createMockSettings({ simulatedTimeMs: start, lastRealTimestampMs: start }),
      events: [], dayLogs: [], actionRecords: [], milestones: INITIAL_MILESTONES,
    };
    const userId = input.userProfile.activeParentId;
    const before = input.parents.find(p => p.id === userId)!;
    const r = runAwayCatchup(input, start + 12 * HOUR);
    const user = r.parents.find(p => p.id === userId)!;
    const partner = r.parents.find(p => p.id !== userId)!;
    const partnerBefore = input.parents.find(p => p.id !== userId)!;
    expect(user.energy).toBeGreaterThanOrEqual(before.energy);
    expect(partner.energy).toBeLessThan(partnerBefore.energy);
  });

  it('a brief tab switch adds no "while you were away" entry', () => {
    const start = BASE + 9 * HOUR;
    const input = {
      baby: createMockBaby({ birthTimestamp: start }),
      babyState: createMockState({ hunger: 10 }),
      parents: createMockParents(),
      userProfile: createMockUserProfile(),
      settings: createMockSettings({ simulatedTimeMs: start, lastRealTimestampMs: start, timeSpeed: 1 }),
      events: [], dayLogs: [], actionRecords: [], milestones: INITIAL_MILESTONES,
    };
    const r = runAwayCatchup(input, start + 5000);
    expect(r.events.some(e => e.type === 'away_summary')).toBe(false);
  });
});

import { feedSliderConfig, feedSliderValue } from '../utils/units';
describe('feed slider across a units change', () => {
  it('keeps the same real volume when switching from fl oz to ml', () => {
    const ml = feedSliderConfig('imperial').toMl(3); // 3 fl oz
    const metricValue = feedSliderValue(ml, 'metric');
    expect(feedSliderConfig('metric').toMl(metricValue)).toBeGreaterThanOrEqual(80);
    expect(feedSliderConfig('metric').toMl(metricValue)).toBeLessThanOrEqual(100);
  });
  it('round-trips back to 3 fl oz', () => {
    const ml = feedSliderConfig('metric').toMl(feedSliderValue(feedSliderConfig('imperial').toMl(3), 'metric'));
    expect(feedSliderValue(ml, 'imperial')).toBe(3);
  });
});

describe('journal totals only count care that happened', () => {
  const run = (action: 'feed' | 'change_diaper', state: Parameters<typeof createMockState>[0]) => {
    const before = createMockState(state);
    const r = SimulationEngine.applyAction(action, createMockBaby({ birthTimestamp: BASE }), before, createMockParents(), 'parent_1', settingsAt(NOON));
    return { before, after: r.nextState, log: accumulateAction([], 0, r.record)[0] };
  };
  it('a clean-nappy check is not a change and keeps the last-changed time', () => {
    const { before, after, log } = run('change_diaper', { diaperSoiled: 5, diaperType: 'clean', lastDiaperTimestamp: NOON - HOUR });
    expect(log.diaperChanges).toBe(0);
    expect(log.userActions).toBe(1);
    expect(after.lastDiaperTimestamp).toBe(before.lastDiaperTimestamp);
  });
  it('a refused feed is not a feed', () => {
    expect(run('feed', { hunger: 5 }).log.feeds).toBe(0);
  });
  it('real care still counts', () => {
    expect(run('change_diaper', { diaperSoiled: 70, diaperType: 'wet' }).log.diaperChanges).toBe(1);
    expect(run('feed', { hunger: 70 }).log.feeds).toBe(1);
  });
});

describe('a wet nappy keeps getting wetter', () => {
  const soiledAfter = (minutes: number, stepMinutes: number, seed: number) => {
    let x = seed;
    const random = vi.spyOn(Math, 'random').mockImplementation(() => { x = (x * 16807) % 2147483647; return x / 2147483647; });
    const settings = createMockSettings();
    let baby = createMockBaby(), parents = createMockParents(), time = settings.simulatedTimeMs;
    let state = createMockState({ diaperType: 'wet', diaperSoiled: 22, lastDiaperTimestamp: time - 130 * 60_000 });
    for (let t = 0; t < minutes; t += stepMinutes) {
      const r = SimulationEngine.tick(baby, state, parents, 'parent_1', { ...settings, simulatedTimeMs: time }, stepMinutes * 60_000, [], INITIAL_MILESTONES);
      baby = r.nextBaby; state = r.nextState; parents = r.nextParents; time += stepMinutes * 60_000;
    }
    random.mockRestore();
    return state.diaperSoiled;
  };
  it('at the same pace whether the app ticks quickly or catches up in big steps', () => {
    const mean = (step: number) => Array.from({ length: 40 }, (_, i) => soiledAfter(180, step, 1000 + i * 7919)).reduce((a, b) => a + b, 0) / 40;
    expect(mean(0.5)).toBeGreaterThan(65);
    expect(mean(5)).toBeGreaterThan(65);
    expect(Math.abs(mean(0.5) - mean(5))).toBeLessThan(15);
  });
});
