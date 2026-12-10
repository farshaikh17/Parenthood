/** @license SPDX-License-Identifier: Apache-2.0 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BabyState, SimulationEvent } from '../types';
import { encodeBackup, decodeBackup } from '../backup/backup';
import { INITIAL_MILESTONES } from './initialData';
import { getDefaultSettings } from './storage';
import { SimulationEngine } from './engine';
import { acknowledgeEvent, applyCareEventOutcomes, wasActuallyResolved } from './eventOutcomes';
import { createMockBaby, createMockParents, createMockSettings, createMockState, createMockUserProfile } from './testUtils';

const settings = createMockSettings();
const event = (type: SimulationEvent['type']): SimulationEvent => ({
  id: type, type, timestamp: settings.simulatedTimeMs, dayNumber: 0,
  title: '', description: '', educationalNote: '', resolved: false, severity: 'warning',
});
function care(action: string, state: BabyState, events: SimulationEvent[], source: 'user' | 'autopilot' = 'user') {
  const result = SimulationEngine.applyAction(action, createMockBaby(), state, createMockParents(), 'parent_1', settings, {}, { source });
  return applyCareEventOutcomes(events, state, result.nextState, result.record);
}

afterEach(() => vi.restoreAllMocks());

describe('factual event outcomes', () => {
  it('burping does not handle hunger, wake events, or a diaper; feeding handles hunger only', () => {
    const original = [event('hunger_cue'), event('night_waking'), event('diaper_blowout')];
    const state = createMockState({ hunger: 95, gasDiscomfort: 0, diaperSoiled: 80, diaperType: 'dirty' });
    expect(care('burp', state, original)).toBe(original);
    expect(care('feed', state, original).map(e => e.resolved)).toEqual([true, false, false]);
    const changed = care('change_diaper', state, original, 'autopilot');
    expect(changed.map(e => e.resolved)).toEqual([false, false, true]);
    expect(changed[2].resolvedBy).toBe('autopilot');
  });

  it('a refused bedtime leaves wake events untouched; actual sleep settles them', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const original = [event('night_waking'), event('sleep_regression'), event('hunger_cue')];
    expect(care('put_to_sleep', createMockState({ hunger: 95, sleepiness: 90 }), original)).toBe(original);
    expect(care('put_to_sleep', createMockState({ hunger: 10, sleepiness: 90 }), original).map(e => e.resolved)).toEqual([true, true, false]);
  });

  it('round-trips acknowledgment through the unchanged strict v1 backup reader', () => {
    const acknowledged = acknowledgeEvent(event('night_waking'));
    const raw = encodeBackup({
      baby: createMockBaby(), babyState: createMockState(), parents: createMockParents(),
      userProfile: createMockUserProfile(), settings: getDefaultSettings(), milestones: INITIAL_MILESTONES,
      events: [acknowledged], actionRecords: [], journalEntries: [], dayLogs: [],
    });
    expect(JSON.parse(raw).version).toBe(1);
    expect(wasActuallyResolved(decodeBackup(raw).events[0])).toBe(false);
  });

  it('dismissal does not count as handled or get rewritten by a later care action', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const acknowledged = acknowledgeEvent(event('night_waking'));
    expect(acknowledged.resolved).toBe(true);
    expect(wasActuallyResolved(acknowledged)).toBe(false);
    const stats = SimulationEngine.calculateScore(createMockState(), createMockParents(), [], [acknowledged], createMockUserProfile());
    expect(stats.responsivenessRatePercent).toBe(0);
    expect(stats.nighttimeWakingsHandled).toBe(0);
    const settled = care('put_to_sleep', createMockState({ hunger: 10, sleepiness: 90 }), [acknowledged]);
    expect(wasActuallyResolved(settled[0])).toBe(false);
    expect(acknowledged.resolvedAt).toBeUndefined();
    expect(settled[0]).toEqual(acknowledged);
  });
});
