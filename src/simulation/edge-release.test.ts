import { describe, expect, it, vi, afterEach } from 'vitest';
import { runAwayCatchup } from './autopilot';
import { SimulationEngine } from './engine';
import { INITIAL_MILESTONES } from './initialData';
import { createMockBaby, createMockParents, createMockSettings, createMockState, createMockUserProfile } from './testUtils';

const start = 1_700_000_000_000;
const H = 3_600_000;
const DAY = 24 * H;
const M = 60_000;
const fresh = () => ({
  baby: createMockBaby({ birthTimestamp: start }),
  babyState: createMockState({ hunger: 10, isSleeping: true }),
  parents: createMockParents(),
  userProfile: createMockUserProfile(),
  settings: createMockSettings({ simulatedTimeMs: start, lastRealTimestampMs: start }),
  events: [], dayLogs: [], actionRecords: [], milestones: INITIAL_MILESTONES,
});

afterEach(() => vi.restoreAllMocks());

describe('care-day and attribution edge cases', () => {
  it('allocates a six-minute overnight sleep interval to both birth-relative care days', () => {
    vi.spyOn(Math,'random').mockReturnValue(0.999);
    const input = fresh();
    input.settings.simulatedTimeMs = start + DAY - 3 * M;
    const r = runAwayCatchup(input, start + 6 * M);
    expect(r.dayLogs.map(({ dayNumber, sleepMinutes }) => ({ dayNumber, sleepMinutes }))).toEqual([
      { dayNumber: 0, sleepMinutes: 3 },
      { dayNumber: 1, sleepMinutes: 3 },
    ]);
  });

  it('an interval ending exactly on the boundary counts its sleep on the previous day', () => {
    vi.spyOn(Math,'random').mockReturnValue(0.999);
    const input = fresh();
    input.settings.simulatedTimeMs = start + DAY - 5 * M;
    const r = runAwayCatchup(input, start + 5 * M);
    expect(r.dayLogs.map(({ dayNumber, sleepMinutes }) => ({ dayNumber, sleepMinutes }))).toEqual([
      { dayNumber: 0, sleepMinutes: 5 },
    ]);
  });

  it('keeps user stats and logs attributed to the right caregiver during alternating same-timestamp care', () => {
    const data = fresh();
    let state = createMockState({ hunger: 90, comfort: 10, sleepiness: 0 });
    let parents = data.parents;
    const ids = new Set();
    for (let i = 0; i < 20; i++) {
      const id = parents[i % 2].id;
      const result = SimulationEngine.applyAction(i % 2 === 0 ? 'feed' : 'burp', data.baby, state, parents, id, data.settings);
      expect(result.record.performedByParentId).toBe(id);
      expect(result.record.source).toBe('user');
      expect(result.nextParents[(i + 1) % 2]).toEqual(parents[(i + 1) % 2]);
      ids.add(result.record.id);
      // Keep a real need each round: care the baby doesn't need isn't counted as a soothing attempt
      state = { ...result.nextState, hunger: 90, gasDiscomfort: 60 };
      parents = result.nextParents;
    }
    expect(ids.size).toBe(20);
    expect(state.caregiverEffectiveness?.[parents[0].id].sootheAttempts).toBe(10);
    expect(state.caregiverEffectiveness?.[parents[1].id].sootheAttempts).toBe(10);
  });

  it('does not apply away work to the active partner or count simulated actions as user actions', () => {
    vi.spyOn(Math,'random').mockReturnValue(0.999);
    const data = fresh();
    data.userProfile.activeParentId = 'parent_2';
    const r = runAwayCatchup(data, start + 8 * H);
    expect(r.events[0].description).toMatch(/Alex \(simulated\)/);
    expect(r.actionRecords.length).toBeGreaterThan(0);
    expect(r.actionRecords.every(a => a.performedByParentId === 'autopilot')).toBe(true);
    expect(r.dayLogs.every(d => d.userActions === 0)).toBe(true);
    expect(r.parents[1].confidence).toBe(data.parents[1].confidence);
  });
});
