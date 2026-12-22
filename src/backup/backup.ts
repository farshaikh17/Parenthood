/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { isShelfBook, MAX_SHELF } from '../simulation/shelf';
import { MAX_ACTIONS, MAX_EVENTS, normalizeSimulationTiming, upgradeSave, type AppSavedData } from '../simulation/storage';

const MAX_BACKUP_MIB = 8;
export const MAX_BACKUP_BYTES = MAX_BACKUP_MIB * 1024 * 1024;
const BACKUP_TOO_LARGE = `This backup is too large (maximum ${MAX_BACKUP_MIB} MiB).`;
export const RESTORE_KEY = 'parenthood_restored_save_v1';
const FORMAT = 'parenthood-backup';
const VERSION = 1;

type Check = (value: unknown) => boolean;
type RecordValue = Record<string, unknown>;
const record = (x: unknown): x is RecordValue =>
  x !== null && typeof x === 'object' && Object.getPrototypeOf(x) === Object.prototype;
const str = (max = 32768): Check => x => typeof x === 'string' && x.length <= max;
const id: Check = x => typeof x === 'string' && x.length > 0 && x.length <= 256 &&
  x !== '__proto__' && x !== 'constructor' && x !== 'prototype';
const num = (min = 0, max = Number.MAX_SAFE_INTEGER): Check =>
  x => typeof x === 'number' && Number.isFinite(x) && x >= min && x <= max;
const positive = num(Number.MIN_VALUE);
const timestamp = num(0, 8.64e15 - 86400000 * 100000);
const day = num(0, 36525);
const percent = num(0, 100);
const bool: Check = x => typeof x === 'boolean';
const oneOf = (...values: string[]): Check => x => typeof x === 'string' && values.includes(x);
const array = (check: Check, max: number): Check => x => Array.isArray(x) && x.length <= max && x.every(check);
const shape = (required: Record<string, Check>, optional: Record<string, Check> = {}): Check => {
  const entries = Object.entries(required);
  return x => record(x) &&
    entries.every(([key, check]) => Object.hasOwn(x, key) && check(x[key])) &&
    Object.keys(x).every(key => Object.hasOwn(required, key) || (Object.hasOwn(optional, key) && optional[key](x[key])));
};

const map = (check: Check, max: number): Check => x => record(x) && Object.keys(x).length <= max && Object.entries(x).every(([k, v]) => id(k) && check(v));

const parent = shape({
  id, name: str(), role: oneOf('primary', 'secondary', 'solo'),
  workStatus: oneOf('full_time', 'part_time', 'parental_leave', 'homemaker'),
  sleepDebtHours: num(), stressLevel: percent, confidence: percent, knowledgeScore: percent, energy: percent,
});
const profile = shape({
  id, motivation: oneOf('planning_children', 'newly_married', 'curious_adult', 'future_prep'),
  householdType: oneOf('single', 'two_parent'), primaryParentName: str(), onboardingCompleted: x => x === true,
  activeParentId: id, createdAt: timestamp,
}, { partnerName: str() });
const look = shape({
  skin: oneOf('porcelain', 'sand', 'honey', 'chestnut', 'cocoa'), hair: oneOf('fuzz', 'tuft', 'curls', 'fringe'),
  hairColour: oneOf('black', 'brown', 'copper', 'fair'), outfit: oneOf('marigold', 'sky', 'leaf', 'berry'),
});
const baby = shape({
  id, name: str(), sex: oneOf('girl', 'boy', 'surprise'),
  birthWeightGrams: positive, birthLengthCm: positive, currentWeightGrams: positive, currentLengthCm: positive,
  temperament: oneOf('easygoing', 'sensitive', 'intense', 'active', 'cautious'),
  birthTimestamp: timestamp, developmentalAgeDays: day,
}, { personality: shape({
  seed: num(0, 0xffffffff), soothability: num(0, 2), hungerTolerance: num(0, 2), sleepCycleFactor: num(0, 2),
  sensitivity: num(0, 1), sociability: num(0, 1), cryIntensity: oneOf('gentle', 'moderate', 'loud', 'piercing'),
  settleInCotSkill: percent, heldToSleepHabit: percent,
}), appearance: look, sibling: shape({ name: str(200), look }), room: shape({
  wall: oneOf('mint', 'sun', 'rose', 'sky'), rug: oneOf('cream', 'berry', 'sea', 'leaf'), hang: oneOf('none', 'stars', 'balloon', 'birds'),
}), life: shape({
  moments: map(str(64), 128), foods: map(num(0, 1e6), 64), seen: array(str(64), 128), outings: num(0, 1e6), games: map(num(0, 1e6), 32),
}, { lastMomentAt: timestamp, firstOutingDay: day }) });
const caregiverStats = shape({
  sootheAttempts: num(), sootheSuccesses: num(), avgTimeToComfortMinutes: num(), affinityScore: percent,
}, { lastSoothedTimestamp: timestamp });
const diaper = oneOf('clean', 'wet', 'dirty', 'both');
const state = shape({
  hunger: percent, sleepiness: percent, diaperSoiled: percent, gasDiscomfort: percent, comfort: percent, energy: percent,
  diaperType: diaper, isSleeping: bool, sleepMinutesElapsed: num(), awakeMinutesElapsed: num(),
  healthState: oneOf('healthy', 'sniffles', 'unsettled_tummy'),
  mood: oneOf('sleeping_deep', 'sleeping_light', 'drowsy', 'quiet_alert', 'playful', 'fussy', 'active_crying', 'inconsolable'),
  lastFedTimestamp: timestamp, lastDiaperTimestamp: timestamp, lastBurpedTimestamp: timestamp,
  lastSootherTimestamp: timestamp, lastTummyTimeTimestamp: timestamp, cryingMinutesContinuous: num(),
}, {
  solidFoodHunger: percent, comfortModifier: num(-40, 40), lastSolidsTimestamp: timestamp, healthUntil: timestamp, illnessEpisodes: num(),
  growthSpurtUntil: timestamp, lastGrowthSpurtAgeDays: day, postVaccineUntil: timestamp,
  lastVaccinationAgeDays: day, lastEveningFussDay: day,
  caregiverEffectiveness: x => record(x) && Object.keys(x).length <= 2 &&
    Object.entries(x).every(([key, stats]) => id(key) && caregiverStats(stats)),
});
const hour: Check = x => Number.isInteger(x) && num(0, 23)(x);
const settings = shape({
  difficulty: oneOf('realistic', 'hardcore'), timeSpeed: num(1, 1200), isPaused: bool, nighttimeAlertsEnabled: bool,
  nighttimeQuietStartHour: hour, nighttimeQuietEndHour: hour, soundEffectsEnabled: bool, simulatedTimeMs: timestamp,
  unitSystem: oneOf('imperial', 'metric'), developerMode: bool, awayAutopilotEnabled: bool,
  awayCatchupMaxSimHours: num(0, 24), compressionSchedule: array(shape({
    untilAgeDays: num(1, 365), devDaysPerRealDay: num(1, 24),
  }), 16),
}, { lastRealTimestampMs: timestamp });
const source = oneOf('user', 'autopilot', 'system');
const delta = num(-100, 100);
const action = shape({
  id, actionType: oneOf('feed', 'feed_solids', 'burp', 'change_diaper', 'rock', 'cuddle', 'put_to_sleep',
    'tummy_time', 'bathe', 'observe', 'parent_break', 'switch_parent', 'play', 'outing'),
  timestamp, performedByParentId: id, source, details: str(), effectiveness: oneOf('excellent', 'moderate', 'ineffective'),
  deltaSummary: shape({}, { hunger: delta, comfort: delta, sleepiness: delta, gas: delta, parentStress: delta, parentConfidence: delta }),
});
const event = shape({
  id, timestamp, dayNumber: day, type: oneOf('crying_spell', 'hunger_cue', 'diaper_blowout', 'cluster_feeding',
    'night_waking', 'gas_fussy', 'first_smile', 'developmental_milestone', 'parent_exhaustion', 'overtired_meltdown',
    'peaceful_nap', 'rolls_over', 'sleep_regression', 'solid_food_interest', 'away_summary', 'growth_spurt',
    'evening_fussiness', 'illness_start', 'illness_end', 'vaccination', 'sync'),
  title: str(), description: str(), educationalNote: str(), severity: oneOf('info', 'warning', 'urgent'), resolved: bool,
}, {
  source, resolvedAt: timestamp, resolvedBy: source,
  snapshot: shape({
    hunger: percent, sleepiness: percent, gasDiscomfort: percent, diaperSoiled: percent, diaperType: diaper,
    comfort: percent, awakeMinutes: num(), sleepMinutes: num(), isSleeping: bool, isNight: bool,
    minutesSinceFeed: num(-1440), minutesSinceDiaper: num(-1440), developmentalAgeDays: day,
  }),
});
const journal = shape({
  id, dayNumber: day, simDateString: str(256), title: str(), summary: str(), reflection: str(), educationalInsight: str(),
  stats: shape({
    feedsCount: num(), diapersCount: num(), sleepHoursTotal: num(), cryingMinutesTotal: num(),
    avgParentStress: percent, derivedFromLog: bool,
  }),
  milestonesEarned: array(str(), 64),
}, { parentNotes: str(MAX_BACKUP_BYTES) });
const milestone = shape({
  id, title: str(), category: oneOf('motor', 'social', 'cognitive', 'sleep_growth'), minAgeDays: day,
  description: str(), educationalInsight: str(), unlocked: bool,
}, { unlockedAtTimestamp: timestamp });
const dayLog = shape({
  dayNumber: day, feeds: num(), diaperChanges: num(), sleepMinutes: num(), cryingMinutes: num(),
  nightWakings: num(), autopilotActions: num(), userActions: num(), parentStressSum: num(), parentStressSamples: num(),
});
const snapshot = shape({
  userProfile: profile, baby, babyState: state, parents: array(parent, 2), settings,
  actionRecords: array(action, MAX_ACTIONS), events: array(event, MAX_EVENTS),
  journalEntries: array(journal, 8192), milestones: array(milestone, 64), dayLogs: array(dayLog, 8192),
}, { shelf: array(isShelfBook, MAX_SHELF) });

export function compactSave(data: AppSavedData): AppSavedData {
  return { ...data, actionRecords: data.actionRecords.slice(0, MAX_ACTIONS), events: data.events.slice(0, MAX_EVENTS) };
}

export function encodeBackup(data: AppSavedData): string {
  const json = JSON.stringify({ format: FORMAT, version: VERSION, data: compactSave(data) });
  decodeBackup(json); // Never offer an export this version of the app cannot import.
  return json;
}

export function decodeBackup(json: string, enforceFileLimit = true): AppSavedData {
  if (enforceFileLimit && (json.length > MAX_BACKUP_BYTES || new TextEncoder().encode(json).length > MAX_BACKUP_BYTES)) {
    throw new Error(BACKUP_TOO_LARGE);
  }
  let raw: unknown;
  try { raw = JSON.parse(json); } catch { throw new Error('This file is not valid backup JSON.'); }
  if (!record(raw) || raw.format !== FORMAT) throw new Error('Choose a backup exported from Parenthood.');
  if (raw.version !== VERSION) throw new Error('This backup version is not supported by this app.');
  if (!shape({ format: x => x === FORMAT, version: x => x === VERSION, data: snapshot })(raw)) {
    throw new Error('This Parenthood backup is incomplete or contains invalid data.');
  }
  const data = raw.data as AppSavedData;
  const parents = new Set(data.parents.map(p => p.id));
  if (parents.size !== (data.userProfile.householdType === 'single' ? 1 : 2) ||
      !parents.has(data.userProfile.activeParentId) ||
      data.parents.length !== parents.size ||
      data.settings.simulatedTimeMs < data.baby.birthTimestamp ||
      data.settings.compressionSchedule.some((row, i, rows) => i > 0 && row.untilAgeDays <= rows[i - 1].untilAgeDays) ||
      Object.keys(data.babyState.caregiverEffectiveness ?? {}).some(key => !parents.has(key) && key !== 'autopilot') ||
      new Set(data.dayLogs.map(row => row.dayNumber)).size !== data.dayLogs.length ||
      data.dayLogs.some(row => !Number.isInteger(row.parentStressSamples) || row.parentStressSum > 100 * row.parentStressSamples)) {
    throw new Error('This backup has conflicting caregiver, timeline or settings data.');
  }
  return upgradeSave({ ...data, settings: normalizeSimulationTiming(data.settings) });
}

export async function readBackup(file: File): Promise<AppSavedData> {
  if (file.size > MAX_BACKUP_BYTES) throw new Error(BACKUP_TOO_LARGE);
  try {
    return decodeBackup(new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()));
  } catch (error) {
    if (error instanceof TypeError || error instanceof DOMException) throw new Error('This file could not be read as UTF-8.');
    throw error;
  }
}

/** Import becomes durable before callers update any in-memory state. A failed write leaves the old save untouched. */
export function persistRestore(storage: Pick<Storage, 'setItem'>, data: AppSavedData, now: number) {
  // Import is intentional time travel; never simulate the time between export and import as an absence.
  const restored = { ...data, settings: normalizeSimulationTiming({ ...data.settings, lastRealTimestampMs: now }) };
  const incoming = encodeBackup(restored);
  try {
    storage.setItem(RESTORE_KEY, incoming);
  } catch {
    throw new Error('The browser could not save this backup. Your current simulation was not replaced.');
  }
  return { data: restored, raw: incoming };
}

/** Writes a playable local snapshot; null means first save or migration from older keys. */
export function writeRestoredSave(storage: Pick<Storage, 'getItem' | 'setItem'>, previous: string | null, data: AppSavedData): string {
  if (storage.getItem(RESTORE_KEY) !== previous) throw new Error('This simulation changed in another tab. Export this copy if needed, then reload before playing.');
  const raw = JSON.stringify({ format: FORMAT, version: VERSION, data: compactSave(data) });
  // A browser accepting the write is not enough: keep the prior durable snapshot if
  // current in-memory data cannot be reopened by this version of the app.
  decodeBackup(raw, false);
  storage.setItem(RESTORE_KEY, raw);
  return raw;
}
