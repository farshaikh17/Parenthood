/** @license SPDX-License-Identifier: Apache-2.0 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AUTOPILOT_DEFAULTS, runAwayCatchup, type AwayCatchupInput } from './autopilot';
import { advanceDevelopmentalAge, DEFAULT_COMPRESSION_SCHEDULE, isJourneyComplete } from './clock';
import { SimulationEngine } from './engine';
import { buildJourneyReport } from './report';
import { INITIAL_MILESTONES } from './initialData';
import { seededRandom } from './personality';
import { loadSavedAppData, MAX_ACTIONS, MAX_EVENTS, saveAppData } from './storage';
import { createMockBaby, createMockParents, createMockSettings, createMockState, createMockUserProfile } from './testUtils';
import type { TemperamentType } from '../types';

const DAY = 86_400_000;
const START = 1_700_000_000_000;

function input(temperament: TemperamentType = 'easygoing', hardcore = false): AwayCatchupInput {
  return {
    baby: createMockBaby({ temperament }),
    babyState: createMockState(),
    parents: createMockParents(),
    userProfile: createMockUserProfile(),
    settings: createMockSettings({
      simulatedTimeMs: START, lastRealTimestampMs: START, compressionSchedule: DEFAULT_COMPRESSION_SCHEDULE,
      difficulty: hardcore ? 'hardcore' : 'realistic',
    }),
    events: [], actionRecords: [], milestones: INITIAL_MILESTONES, dayLogs: [],
  };
}

function mockStorage() {
  const storage = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  });
  return storage;
}

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('Production journey / offline regression', () => {
  const temperaments: TemperamentType[] = ['easygoing', 'sensitive', 'active', 'intense', 'cautious'];
  it.each(temperaments)('completes 75 care days from a saved journey, realistic and hardcore: %s', temperament => {
    for (const hardcore of [false, true]) {
      vi.spyOn(Math, 'random').mockImplementation(seededRandom(20261209 + temperaments.indexOf(temperament)));
      mockStorage();
      let state = input(temperament, hardcore);
      saveAppData(state);
      for (let day = 1; day <= 75; day++) {
        const before = loadSavedAppData();
        expect(before.baby).toEqual(state.baby);
        expect(before.babyState).toEqual(state.babyState);
        expect(before.actionRecords.length).toBeLessThanOrEqual(MAX_ACTIONS);
        expect(before.events.length).toBeLessThanOrEqual(MAX_EVENTS);
        const now = START + day * DAY;
        const care = vi.spyOn(SimulationEngine, 'applyAction');
        const result = runAwayCatchup({ ...before, baby: before.baby!, babyState: before.babyState! }, now);
        // Just before the handover, only a meltdown is seen to
        for (const [, , cared, , , at] of care.mock.calls) if (at.simulatedTimeMs >= now - AUTOPILOT_DEFAULTS.handbackWindowMinutes * 60_000) expect(cared.mood).toBe('inconsolable');
        care.mockRestore();
        expect(result.babyState.mood).not.toBe('inconsolable');
        expect(result.processedSimMs).toBe(DAY);
        expect(result.settings.simulatedTimeMs).toBe(now);
        expect(result.settings.lastRealTimestampMs).toBe(now);
        expect(result.baby.developmentalAgeDays).toBeCloseTo(advanceDevelopmentalAge(0, day * DAY, DEFAULT_COMPRESSION_SCHEDULE), 7);
        expect(result.baby.currentWeightGrams).toBeGreaterThanOrEqual(state.baby.currentWeightGrams);
        expect(result.baby.currentLengthCm).toBeGreaterThanOrEqual(state.baby.currentLengthCm);
        const { hunger, sleepiness, diaperSoiled, gasDiscomfort, comfort, energy } = result.babyState;
        for (const level of [hunger, sleepiness, diaperSoiled, gasDiscomfort, comfort, energy]) {
          expect(level).toBeGreaterThanOrEqual(0);
          expect(level).toBeLessThanOrEqual(100);
        }
        for (const parent of result.parents) {
          expect(parent.confidence).toBe(state.parents.find(p => p.id === parent.id)?.confidence);
          expect(parent.energy).toBeGreaterThanOrEqual(0);
          expect(parent.energy).toBeLessThanOrEqual(100);
          expect(parent.stressLevel).toBeGreaterThanOrEqual(0);
          expect(parent.stressLevel).toBeLessThanOrEqual(100);
        }
        const fresh = result.actionRecords.filter(a => a.timestamp > now - DAY);
        expect(fresh.length).toBe(Object.values(result.autopilotSummary!).reduce((a, n) => a + n, 0));
        expect(fresh.every(a => a.source === 'autopilot' && a.timestamp <= now)).toBe(true);
        expect(result.events[0]).toMatchObject({ type: 'away_summary', timestamp: now });
        expect(new Set(result.events.map(e => e.id)).size).toBe(result.events.length);
        const repeated = runAwayCatchup(result, now);
        expect(repeated.processedSimMs).toBe(0);
        expect(repeated.events).toBe(result.events);
        state = result;
        saveAppData(state);
      }
      const saved = loadSavedAppData();
      expect(isJourneyComplete(saved.baby!)).toBe(true);
      expect(saved.dayLogs.reduce((n, d) => n + d.autopilotActions, 0)).toBeGreaterThan(MAX_ACTIONS);
      expect(new Set(saved.dayLogs.map(d => d.dayNumber)).size).toBe(saved.dayLogs.length);
    }
  }, 40_000);

  it('reports a refused legacy save instead of claiming it was stored', () => {
    const local = mockStorage();
    const data = input();
    expect(saveAppData({ baby: data.baby })).toBe(true);
    const before = [...local.entries()];
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => local.get(key) ?? null,
      setItem: () => { throw new DOMException('Storage full', 'QuotaExceededError'); },
    });
    expect(saveAppData({ baby: { ...data.baby, name: 'Refused update' } })).toBe(false);
    expect([...local.entries()]).toEqual(before);
  });

  it('skips old details across a 90-day gap but advances both clocks; pause and wall-clock rollback never advance', () => {
    vi.spyOn(Math, 'random').mockImplementation(seededRandom(42));
    const origin = input();
    const result = runAwayCatchup(origin, START + 90 * DAY);
    expect(result.processedSimMs).toBe(DAY);
    expect(result.settings.simulatedTimeMs).toBe(START + 90 * DAY);
    expect(result.baby.developmentalAgeDays).toBe(395);
    expect(result.dayLogs.every(d => d.dayNumber >= 89)).toBe(true);
    expect(runAwayCatchup(result, START + 30 * DAY).processedSimMs).toBe(0);
    expect(runAwayCatchup({ ...result, settings: { ...result.settings, isPaused: true } }, START + 95 * DAY).processedSimMs).toBe(0);
  });

  it('reports ongoing illness accurately and resolves it only at the recovery tick', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const data = input();
    const sick = {
      ...data, babyState: createMockState({ hunger: 95, healthState: 'sniffles', healthUntil: START + DAY }),
      events: [{ id: 'illness-1', timestamp: START, dayNumber: 0, type: 'illness_start' as const,
        title: 'Snuffles', description: '', educationalNote: '', severity: 'warning' as const, resolved: false }],
    };
    const ongoing = runAwayCatchup(sick, START + DAY / 4);
    expect(ongoing.autopilotSummary!.feeds).toBeGreaterThan(0);
    expect(ongoing.events.find(e => e.id === 'illness-1')).toMatchObject({ resolved: false });
    const report = buildJourneyReport(ongoing.baby, ongoing.babyState, ongoing.parents, ongoing.userProfile,
      ongoing.actionRecords, ongoing.events, ongoing.dayLogs, ongoing.milestones);
    expect(report.patterns.join(' ')).toMatch(/still ongoing/);
    expect(report.patterns.join(' ')).not.toMatch(/all of which passed/);
    const recovered = runAwayCatchup(ongoing, START + DAY);
    expect(recovered.babyState.healthState).toBe('healthy');
    expect(recovered.events.find(e => e.id === 'illness-1')).toMatchObject({
      resolved: true, resolvedBy: 'system', resolvedAt: START + DAY,
    });
  });

  it('does not apply a learned active-caregiver bonus to autopilot care', () => {
    const data = input();
    const untrained = SimulationEngine.applyAction('feed', data.baby, data.babyState, data.parents, 'parent_1', data.settings, {}, { source: 'autopilot' });
    const trainedState = { ...data.babyState, comfort: 30, caregiverEffectiveness: { parent_1: { sootheAttempts: 15, sootheSuccesses: 15, avgTimeToComfortMinutes: 3, affinityScore: 100 } } };
    const noMemoryState = { ...trainedState, caregiverEffectiveness: undefined };
    const control = SimulationEngine.applyAction('feed', data.baby, noMemoryState, data.parents, 'parent_1', data.settings, {}, { source: 'autopilot' });
    const trained = SimulationEngine.applyAction('feed', data.baby, trainedState, data.parents, 'parent_1', data.settings, {}, { source: 'autopilot' });
    expect(untrained.record.source).toBe('autopilot');
    expect(trained.nextState.comfort).toBe(control.nextState.comfort);
    expect(trained.nextState.caregiverEffectiveness).toEqual(trainedState.caregiverEffectiveness);
  });

  it('recovers independent valid records when optional records and clock config are corrupted', () => {
    const storage = mockStorage();
    const data = input();
    saveAppData(data);
    storage.set('parenthood_actions', '{"invalid"');
    storage.set('parenthood_events', '{}');
    storage.set('parenthood_milestones', '[null]');
    storage.set('parenthood_settings', JSON.stringify({ ...data.settings, timeSpeed: 300, isPaused: true, awayCatchupMaxSimHours: 9000, compressionSchedule: [null] }));
    const result = loadSavedAppData();
    expect(result.baby).toEqual(data.baby);
    expect(result.babyState).toEqual(data.babyState);
    expect(result.parents).toEqual(data.parents);
    expect(result.events).toEqual([]);
    expect(result.actionRecords).toEqual([]);
    expect(result.milestones).toEqual(INITIAL_MILESTONES);
    expect(result.settings).toMatchObject({ timeSpeed: 1, isPaused: false, awayCatchupMaxSimHours: 24, compressionSchedule: DEFAULT_COMPRESSION_SCHEDULE });
  });
});
