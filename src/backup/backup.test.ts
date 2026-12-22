/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it, vi } from 'vitest';
import { decodeBackup, encodeBackup, MAX_BACKUP_BYTES, persistRestore, readBackup, RESTORE_KEY, writeRestoredSave } from './backup';
import { getDefaultSettings, MAX_ACTIONS, MAX_EVENTS, type AppSavedData } from '../simulation/storage';
import { INITIAL_MILESTONES } from '../simulation/initialData';
import { runAwayCatchup } from '../simulation/autopilot';
import { SimulationEngine } from '../simulation/engine';
import { autoJournalEntry } from '../simulation/report';
import { getDayLog } from '../simulation/dayLog';
import { createMockBaby, createMockParents, createMockState, createMockUserProfile } from '../simulation/testUtils';

const start = 1700000000000;
const day = 86_400_000;
const fixture = (): AppSavedData => ({
  baby: createMockBaby(), babyState: createMockState(), parents: createMockParents(), userProfile: createMockUserProfile(),
  settings: { ...getDefaultSettings(), simulatedTimeMs: start, lastRealTimestampMs: start },
  actionRecords: [], events: [], journalEntries: [], milestones: INITIAL_MILESTONES, dayLogs: [],
});
const storage = () => {
  const cache = new Map<string, string>();
  return { getItem: (key: string) => cache.get(key) ?? null, setItem: vi.fn((key: string, value: string) => { cache.set(key, value); }) };
};

describe('Parenthood save file', () => {
  it('round trips a playable legacy snapshot, preserving Unicode and old saves without personality', () => {
    const save = fixture();
    save.baby.name = '小明 💙';
    expect(decodeBackup(encodeBackup(save))).toEqual(save);
  });

  it('keeps the look chosen for the baby, and refuses one it cannot draw', () => {
    const save = fixture();
    save.baby!.appearance = { skin: 'cocoa', hair: 'curls', hairColour: 'black', outfit: 'sky' };
    expect(decodeBackup(encodeBackup(save))).toEqual(save);
    const bad = JSON.parse(encodeBackup(save));
    expect(() => decodeBackup(JSON.stringify(bad).replace('"cocoa"', '"plaid"'))).toThrow();
  });

  it('round trips a large journal without losing long notes or Unicode', () => {
    const save = fixture();
    const note = 'A long private note 💙 '.repeat(2500);
    save.journalEntries = Array.from({ length: 48 }, (_, i) => ({
      ...autoJournalEntry(save.baby!, i, getDayLog([], i), start + i * day, [], []),
      parentNotes: note + i,
    }));
    const raw = encodeBackup(save);
    expect(new TextEncoder().encode(raw).byteLength).toBeGreaterThan(1024 * 1024);
    expect(decodeBackup(raw).journalEntries).toEqual(save.journalEntries);
  });

  it('rejects malformed, unrecognized, future version, and oversized files before reading', async () => {
    expect(() => decodeBackup('{')).toThrow(/valid backup JSON/);
    expect(() => decodeBackup('{}')).toThrow(/exported from Parenthood/);
    expect(() => decodeBackup(encodeBackup(fixture()).replace('"version":1', '"version":2'))).toThrow(/not supported/);
    expect(() => decodeBackup('💙'.repeat(MAX_BACKUP_BYTES / 2))).toThrow(/too large/);
    const read = vi.fn();
    await expect(readBackup({ size: MAX_BACKUP_BYTES + 1, arrayBuffer: read } as unknown as File)).rejects.toThrow(/too large/);
    expect(read).not.toHaveBeenCalled();
    await expect(readBackup(new File([new Uint8Array([255, 255])], 'backup.json'))).rejects.toThrow(/UTF-8/);
  });

  it('rejects unsafe types, unknown keys, conflicting relationships and nonfinite data', () => {
    const json = encodeBackup(fixture());
    for (const mutated of [
      json.replace('"name":"Leo"', '"name":{"type":"script"}'),
      json.replace('"name":"Leo"', '"name":"Leo","__proto__":{"polluted":true}'),
      json.replace('"hunger":20', '"hunger":1e400'),
      json.replace('"hunger":20', '"hunger":101'),
      json.replace('"activeParentId":"parent_1"', '"activeParentId":"missing"'),
      json.replace('"onboardingCompleted":true', '"onboardingCompleted":false'),
      json.replace('"diaperType":"clean"', '"diaperType":"unexpected"'),
      json.replace('"devDaysPerRealDay":2', '"devDaysPerRealDay":0'),
      json.replace('"untilAgeDays":28', '"untilAgeDays":1'),
    ]) expect(() => decodeBackup(mutated)).toThrow(/invalid data|conflicting/);
  });

  it('writes the complete validated snapshot once and treats import as present time', () => {
    const repo = storage();
    const original = fixture();
    const restored = persistRestore(repo, original, start + day);
    expect(repo.setItem).toHaveBeenCalledTimes(1);
    expect(decodeBackup(repo.getItem(RESTORE_KEY))).toEqual(restored.data);
    expect(restored.data.settings.lastRealTimestampMs).toBe(start + day);
    expect(restored.data.settings.simulatedTimeMs).toBe(original.settings.simulatedTimeMs);
  });

  it('leaves the current slot untouched on rejected or quota-failed import', () => {
    const repo = storage();
    const save = fixture();
    const before = persistRestore(repo, save, start).raw;
    expect(() => persistRestore(repo, { ...save, baby: null }, start)).toThrow(/invalid data/);
    expect(repo.getItem(RESTORE_KEY)).toBe(before);
    repo.setItem.mockImplementationOnce(() => { throw new DOMException('Storage full', 'QuotaExceededError'); });
    expect(() => persistRestore(repo, save, start + 100)).toThrow(/was not replaced/);
    expect(repo.getItem(RESTORE_KEY)).toBe(before);
  });

  it('commits the first full save without touching legacy keys on a refused write', () => {
    const repo = storage();
    const contents = fixture();
    repo.setItem('parenthood_baby', JSON.stringify(contents.baby));
    const previousBaby = repo.getItem('parenthood_baby');
    repo.setItem.mockImplementationOnce(() => { throw new DOMException('Storage full', 'QuotaExceededError'); });
    expect(() => writeRestoredSave(repo, null, contents)).toThrow(/Storage full/);
    expect(repo.getItem(RESTORE_KEY)).toBeNull();
    expect(repo.getItem('parenthood_baby')).toBe(previousBaby);
    expect(decodeBackup(writeRestoredSave(repo, null, contents))).toEqual(contents);
  });

  it('does not overwrite a newer restored session from another tab', () => {
    const repo = storage();
    const save = fixture();
    const old = persistRestore(repo, save, start).raw;
    const latest = persistRestore(repo, save, start + 100).raw;
    expect(() => writeRestoredSave(repo, old, save)).toThrow(/another tab/);
    expect(repo.getItem(RESTORE_KEY)).toBe(latest);
  });

  it('rejects day logs whose automatic journal would make the restored slot unreadable', () => {
    const save = fixture();
    save.settings.simulatedTimeMs += day;
    save.dayLogs = [{ ...getDayLog([], 0), parentStressSum: 1000, parentStressSamples: 1 }];
    const raw = JSON.stringify({ format: 'parenthood-backup', version: 1, data: save });
    expect(() => decodeBackup(raw)).toThrow(/invalid data|conflicting/);
  });

  it('preserves the previous readable snapshot if an autosave cannot be reopened', () => {
    const repo = storage();
    const save = fixture();
    const old = persistRestore(repo, save, start).raw;
    const invalid = autoJournalEntry(save.baby!, 0, {
      ...getDayLog([], 0), parentStressSum: 1000, parentStressSamples: 1,
    }, start, [], []);
    expect(invalid.stats.avgParentStress).toBe(1000);
    expect(() => writeRestoredSave(repo, old, { ...save, journalEntries: [invalid] })).toThrow(/invalid data/);
    expect(repo.getItem(RESTORE_KEY)).toBe(old);
    expect(decodeBackup(repo.getItem(RESTORE_KEY))).toEqual(save);
  });

  it('cannot restore hidden developer speed or pause when Developer mode is off', () => {
    const save = fixture();
    save.settings.timeSpeed = 300;
    save.settings.isPaused = true;
    const normalized = decodeBackup(encodeBackup(save)).settings;
    expect(normalized.timeSpeed).toBe(1);
    expect(normalized.isPaused).toBe(false);
  });

  it('can back up a full simulated journey with mature state, journal, milestones and bounded history', () => {
    const initial = fixture();
    let run = { ...initial, processedSimMs: 0, autopilotSummary: null };
    const random = vi.spyOn(Math, 'random').mockReturnValue(0.05);
    try {
      for (let d = 1; d <= 75; d++) {
        const now = start + day * d;
        const tick = runAwayCatchup(run, now);
        const action = SimulationEngine.applyAction('cuddle', tick.baby, tick.babyState, tick.parents, 'parent_1', tick.settings);
        const log = tick.dayLogs.at(-1);
        run = {
          ...run, ...tick, baby: action.nextBaby, babyState: action.nextState, parents: action.nextParents,
          actionRecords: [action.record, ...tick.actionRecords].slice(0, MAX_ACTIONS),
          events: tick.events.slice(0, MAX_EVENTS),
          journalEntries: log ? [autoJournalEntry(tick.baby, log.dayNumber, log, now, tick.milestones, tick.events), ...run.journalEntries] : run.journalEntries,
        };
        const { processedSimMs: _elapsed, autopilotSummary: _autopilot, ...snapshot } = run;
        expect(decodeBackup(encodeBackup(snapshot))).toEqual(snapshot);
      }
      expect(run.baby.developmentalAgeDays).toBeGreaterThanOrEqual(365);
      expect(run.actionRecords).toHaveLength(MAX_ACTIONS);
      expect(run.journalEntries).toHaveLength(75);
    } finally {
      random.mockRestore();
    }
  }, 30_000);
});
