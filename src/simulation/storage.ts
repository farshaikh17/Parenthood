/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { 
  Baby, 
  BabyState, 
  CareActionRecord, 
  DayLog,
  JournalEntry, 
  Milestone, 
  Parent, 
  SimulationEvent, 
  SimulationSettings, 
  UserProfile 
} from '../types';
import { INITIAL_MILESTONES } from './initialData';
import { inchesToCm, lbsOzToGrams } from '../utils/units';
import { DEFAULT_COMPRESSION_SCHEDULE, extendSchedule } from './clock';
import type { ShelfBook } from './shelf';

/**
 * STORAGE / REPOSITORY BOUNDARY
 * localStorage today. Keep every read/write behind this module so it can become
 * IndexedDB / a server database later without touching the engine or the UI.
 */

/** Newest records are kept; older ones are dropped. (Records are stored newest-first.) */
export const MAX_EVENTS = 500;
export const MAX_ACTIONS = 500;

const STORAGE_KEYS = {
  USER_PROFILE: 'parenthood_user_profile',
  BABY: 'parenthood_baby',
  BABY_STATE: 'parenthood_baby_state',
  PARENTS: 'parenthood_parents',
  SETTINGS: 'parenthood_settings',
  ACTIONS: 'parenthood_actions',
  EVENTS: 'parenthood_events',
  JOURNAL: 'parenthood_journal',
  MILESTONES: 'parenthood_milestones',
  DAY_LOGS: 'parenthood_day_logs',
};

export interface AppSavedData {
  userProfile: UserProfile | null;
  baby: Baby | null;
  babyState: BabyState | null;
  parents: Parent[];
  settings: SimulationSettings;
  actionRecords: CareActionRecord[];
  events: SimulationEvent[];
  journalEntries: JournalEntry[];
  milestones: Milestone[];
  dayLogs: DayLog[];
  /** Finished books. Only present in backup files; the shelf itself is stored separately. */
  shelf?: ShelfBook[];
}

/** Adds milestones and months that a save from an earlier version doesn't know about. */
export function upgradeSave(data: AppSavedData): AppSavedData {
  return {
    ...data,
    milestones: INITIAL_MILESTONES.map(m => data.milestones.find(s => s.id === m.id) || m),
    settings: { ...data.settings, compressionSchedule: extendSchedule(data.settings.compressionSchedule) },
  };
}

export function getDefaultSettings(): SimulationSettings {
  return {
    difficulty: 'realistic',
    timeSpeed: 1, // Production: care clock runs in real time. Developer mode can change it.
    isPaused: false,
    nighttimeAlertsEnabled: false,
    nighttimeQuietStartHour: 22,
    nighttimeQuietEndHour: 7,
    soundEffectsEnabled: true,
    simulatedTimeMs: Date.now(),
    lastRealTimestampMs: Date.now(),
    // Pounds and inches only where people use them; it can be changed when the baby arrives or in Settings
    unitSystem: typeof navigator !== 'undefined' && /-(US|LR|MM)$/i.test(navigator.language) ? 'imperial' : 'metric',
    developerMode: false,
    awayAutopilotEnabled: true,
    awayCatchupMaxSimHours: 24,
    compressionSchedule: DEFAULT_COMPRESSION_SCHEDULE,
  };
}

/** Developer-only clock controls may not carry over into the normal journey. */
export function normalizeSimulationTiming(settings: SimulationSettings): SimulationSettings {
  if (!settings.developerMode) return { ...settings, timeSpeed: 1, isPaused: false };
  return {
    ...settings,
    timeSpeed: [1, 60, 300].includes(settings.timeSpeed) ? settings.timeSpeed : 1,
    isPaused: settings.isPaused === true,
  };
}

/** Fills in fields added after a user's data was first saved. */
function migrateSettings(raw: any): SimulationSettings {
  const defaults = getDefaultSettings();
  const merged = { ...defaults, ...(raw || {}) } as SimulationSettings;
  if (!Number.isFinite(merged.simulatedTimeMs)) merged.simulatedTimeMs = defaults.simulatedTimeMs;
  if (!Number.isFinite(merged.lastRealTimestampMs)) merged.lastRealTimestampMs = defaults.lastRealTimestampMs;
  const cap = merged.awayCatchupMaxSimHours;
  if (!Number.isFinite(cap) || cap <= 0 || cap > defaults.awayCatchupMaxSimHours) {
    merged.awayCatchupMaxSimHours = defaults.awayCatchupMaxSimHours;
  }
  const schedule = merged.compressionSchedule;
  if (!Array.isArray(schedule) || schedule.length === 0 || schedule.length > 20 || !schedule.every((stage, i) =>
    stage && Number.isFinite(stage.untilAgeDays) && stage.untilAgeDays > (i === 0 ? 0 : schedule[i - 1].untilAgeDays)
    && Number.isFinite(stage.devDaysPerRealDay) && stage.devDaysPerRealDay > 0
  )) merged.compressionSchedule = defaults.compressionSchedule;
  merged.compressionSchedule = extendSchedule(merged.compressionSchedule);
  return normalizeSimulationTiming(merged);
}

/** Older saves stored imperial units and a fake temperature field. Convert once on load. */
function migrateBaby(raw: any): Baby | null {
  if (!raw) return null;
  if (typeof raw.birthWeightGrams === 'number') {
    // Pre-M2 saves have no developmental age: derive it from care-clock age so nothing resets.
    if (typeof raw.developmentalAgeDays !== 'number') {
      const careDays = Math.max(0, (Date.now() - Number(raw.birthTimestamp || Date.now())) / 86400000);
      return { ...raw, developmentalAgeDays: Math.min(careDays, 200) } as Baby;
    }
    return raw as Baby;
  }
  const birthLbs = Number(raw.birthWeightLbs || 7);
  const birthGrams = lbsOzToGrams(Math.floor(birthLbs), Math.round((birthLbs % 1) * 16));
  const curLbs = Number(raw.currentWeightLbs || birthLbs);
  const curGrams = lbsOzToGrams(Math.floor(curLbs), Math.round((curLbs % 1) * 16));
  return {
    id: raw.id,
    name: raw.name,
    sex: raw.sex,
    temperament: raw.temperament,
    birthTimestamp: raw.birthTimestamp,
    birthWeightGrams: birthGrams,
    birthLengthCm: inchesToCm(Number(raw.birthLengthInches || 19.5)),
    currentWeightGrams: curGrams,
    currentLengthCm: inchesToCm(Number(raw.currentLengthInches || raw.birthLengthInches || 19.5)),
    developmentalAgeDays: Math.min(200, Math.max(0, (Date.now() - Number(raw.birthTimestamp || Date.now())) / 86400000)),
  };
}

function migrateBabyState(raw: any): BabyState | null {
  if (!raw) return null;
  const { temperatureFahrenheit, ...rest } = raw;
  void temperatureFahrenheit;
  const valid = ['healthy', 'sniffles', 'unsettled_tummy'];
  return { ...rest, healthState: valid.includes(rest.healthState) ? rest.healthState : 'healthy' } as BabyState;
}

function migrateRecords<T extends { source?: any }>(list: any[]): T[] {
  return (list || []).map((r: any) => ({ source: 'user', ...r }));
}

/** A damaged optional record must not turn a valid journey into a fresh start. */
function readStored<T>(key: string, fallback: T, validate: (value: unknown) => boolean): T {
  try {
    const json = localStorage.getItem(key);
    if (json === null) return fallback;
    const value: unknown = JSON.parse(json);
    return validate(value) ? value as T : fallback;
  } catch {
    // Treat unreadable records (including disabled storage) as absent.
    return fallback;
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const isRecordArray = (value: unknown): value is Record<string, unknown>[] => Array.isArray(value) && value.every(isRecord);

export function loadSavedAppData(): AppSavedData {
  const savedMilestones = readStored<Milestone[]>(STORAGE_KEYS.MILESTONES, [], isRecordArray);
  // Merge in any milestones added since the save (keeps unlocked state of existing ones).
  const milestones = INITIAL_MILESTONES.map(m => savedMilestones.find(s => s.id === m.id) || m);

  return {
    userProfile: readStored<UserProfile | null>(STORAGE_KEYS.USER_PROFILE, null, isRecord),
    baby: migrateBaby(readStored(STORAGE_KEYS.BABY, null, value => isRecord(value) && typeof value.id === 'string' && Number.isFinite(value.birthTimestamp))),
    babyState: migrateBabyState(readStored(STORAGE_KEYS.BABY_STATE, null, value => isRecord(value) && Number.isFinite(value.hunger) && Number.isFinite(value.sleepiness))),
    parents: readStored<Parent[]>(STORAGE_KEYS.PARENTS, [], isRecordArray),
    settings: migrateSettings(readStored(STORAGE_KEYS.SETTINGS, null, isRecord)),
    actionRecords: migrateRecords<CareActionRecord>(readStored(STORAGE_KEYS.ACTIONS, [], isRecordArray)),
    events: migrateRecords<SimulationEvent>(readStored(STORAGE_KEYS.EVENTS, [], isRecordArray)),
    journalEntries: readStored<JournalEntry[]>(STORAGE_KEYS.JOURNAL, [], isRecordArray),
    milestones,
    dayLogs: readStored<DayLog[]>(STORAGE_KEYS.DAY_LOGS, [], isRecordArray),
  };
}

export function saveAppData(data: Partial<AppSavedData>): boolean {
  try {
    if (data.userProfile !== undefined) {
      localStorage.setItem(STORAGE_KEYS.USER_PROFILE, JSON.stringify(data.userProfile));
    }
    if (data.baby !== undefined) {
      localStorage.setItem(STORAGE_KEYS.BABY, JSON.stringify(data.baby));
    }
    if (data.babyState !== undefined) {
      localStorage.setItem(STORAGE_KEYS.BABY_STATE, JSON.stringify(data.babyState));
    }
    if (data.parents !== undefined) {
      localStorage.setItem(STORAGE_KEYS.PARENTS, JSON.stringify(data.parents));
    }
    if (data.settings !== undefined) {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(data.settings));
    }
    if (data.actionRecords !== undefined) {
      // Records are newest-first: keep the NEWEST records (bug fix: slice(-N) kept the oldest)
      localStorage.setItem(STORAGE_KEYS.ACTIONS, JSON.stringify(data.actionRecords.slice(0, MAX_ACTIONS)));
    }
    if (data.events !== undefined) {
      localStorage.setItem(STORAGE_KEYS.EVENTS, JSON.stringify(data.events.slice(0, MAX_EVENTS)));
    }
    if (data.journalEntries !== undefined) {
      localStorage.setItem(STORAGE_KEYS.JOURNAL, JSON.stringify(data.journalEntries));
    }
    if (data.milestones !== undefined) {
      localStorage.setItem(STORAGE_KEYS.MILESTONES, JSON.stringify(data.milestones));
    }
    if (data.dayLogs !== undefined) {
      localStorage.setItem(STORAGE_KEYS.DAY_LOGS, JSON.stringify(data.dayLogs));
    }
    return true;
  } catch {
    return false;
  }
}

export function resetAppStorage() {
  Object.values(STORAGE_KEYS).forEach(key => localStorage.removeItem(key));
}
