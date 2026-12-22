/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Baby, BabyState, CareActionRecord, JournalEntry, LifeSoFar, Parent, SimulationEvent, SimulationSettings } from '../types';
import { accumulateAction } from '../simulation/dayLog';
import { lifeOf } from '../simulation/life';
import { MAX_ACTIONS, MAX_EVENTS, type AppSavedData } from '../simulation/storage';

const DAY = 86_400_000;
/** Past this, two phones have lived different afternoons and small changes can't be added together. */
const APART = 3 * 60_000;

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const byId = <T extends { id: string }>(list: T[]) => new Map(list.map(x => [x.id, x]));
const newest = <T extends { timestamp: number }>(list: T[], max: number) => list.sort((a, b) => b.timestamp - a.timestamp).slice(0, max);

/** Settings that belong to the baby. The rest (sound, units, night alerts) belong to each phone. */
const SHARED_SETTINGS = ['difficulty', 'awayAutopilotEnabled'] as const satisfies (keyof SimulationSettings)[];

/** What this phone's player did that the other copy doesn't have yet. */
function mineOnly(base: AppSavedData, mine: AppSavedData, theirs: AppSavedData) {
  const had = byId(base.actionRecords), have = byId(theirs.actionRecords);
  const acts = mine.actionRecords.filter(r => r.source === 'user' && !had.has(r.id) && !have.has(r.id));
  const oldNotes = byId(base.journalEntries), newNotes = byId(theirs.journalEntries);
  const notes = mine.journalEntries.filter(j => !same(j, oldNotes.get(j.id)) && !same(j, newNotes.get(j.id)) && !(j.id.startsWith('journal_auto_') && newNotes.has(j.id) && !j.parentNotes));
  const oldEvents = byId(base.events), newEvents = byId(theirs.events);
  const seenTo = mine.events.filter(e => e.resolved && !oldEvents.get(e.id)?.resolved && newEvents.get(e.id)?.resolved === false);
  const life = !same(lifeOf(mine.baby!), lifeOf(base.baby!)) && !same(lifeOf(mine.baby!), lifeOf(theirs.baby!));
  const room = !same(mine.baby!.room, base.baby!.room) && !same(mine.baby!.room, theirs.baby!.room);
  const settings = SHARED_SETTINGS.filter(k => mine.settings[k] !== base.settings[k] && mine.settings[k] !== theirs.settings[k]);
  return { acts, notes, seenTo, life, room, settings, any: acts.length + notes.length + seenTo.length + settings.length > 0 || life || room };
}

export const hasMine = (base: AppSavedData, mine: AppSavedData) => mineOnly(base, mine, base).any;

const counts = (b: Record<string, number>, m: Record<string, number>, t: Record<string, number>) => {
  const out = { ...t };
  for (const k of Object.keys(m)) { const more = m[k] - (b[k] ?? 0); if (more > 0) out[k] = (t[k] ?? 0) + more; }
  return out;
};
function mergeLife(b: LifeSoFar, m: LifeSoFar, t: LifeSoFar): LifeSoFar {
  const mineNew = Object.fromEntries(Object.entries(m.moments).filter(([k, v]) => b.moments[k] !== v && !(k in t.moments)));
  const last = Math.max(m.lastMomentAt ?? 0, t.lastMomentAt ?? 0);
  const firstOut = [m.firstOutingDay, t.firstOutingDay].filter((x): x is number => x !== undefined);
  return {
    ...t, moments: { ...t.moments, ...mineNew }, foods: counts(b.foods, m.foods, t.foods), games: counts(b.games, m.games, t.games),
    seen: [...new Set([...t.seen, ...m.seen])], outings: t.outings + Math.max(0, m.outings - b.outings),
    ...(last > 0 && { lastMomentAt: last }), ...(firstOut.length > 0 && { firstOutingDay: Math.min(...firstOut) }),
  };
}

const NEEDS = ['hunger', 'sleepiness', 'diaperSoiled', 'gasDiscomfort', 'comfort', 'energy'] as const satisfies (keyof BabyState)[];
const WHEN = ['lastFedTimestamp', 'lastDiaperTimestamp', 'lastBurpedTimestamp', 'lastSootherTimestamp', 'lastTummyTimeTimestamp'] as const satisfies (keyof BabyState)[];
/** Both of you did something within the same moment: both count. */
function mergeState(b: BabyState, m: BabyState, t: BabyState, me: string): BabyState {
  const out: BabyState = { ...t };
  for (const k of NEEDS) out[k] = clamp(t[k] + m[k] - b[k], 0, 100);
  for (const k of WHEN) out[k] = Math.max(m[k], t[k]);
  if (m.lastSolidsTimestamp) out.lastSolidsTimestamp = Math.max(m.lastSolidsTimestamp, t.lastSolidsTimestamp ?? 0);
  if (m.solidFoodHunger !== undefined) out.solidFoodHunger = clamp((t.solidFoodHunger ?? m.solidFoodHunger) + m.solidFoodHunger - (b.solidFoodHunger ?? m.solidFoodHunger), 0, 100);
  if (m.comfortModifier !== undefined) out.comfortModifier = clamp((t.comfortModifier ?? 0) + m.comfortModifier - (b.comfortModifier ?? 0), -40, 40);
  if (m.isSleeping !== b.isSleeping) Object.assign(out, { isSleeping: m.isSleeping, mood: m.mood, sleepMinutesElapsed: m.sleepMinutesElapsed, awakeMinutesElapsed: m.awakeMinutesElapsed, cryingMinutesContinuous: m.cryingMinutesContinuous });
  else if (m.mood !== b.mood && m.isSleeping === t.isSleeping) out.mood = m.mood;
  if (m.diaperType !== b.diaperType) out.diaperType = m.diaperType;
  const known = m.caregiverEffectiveness?.[me];
  if (known) out.caregiverEffectiveness = { ...t.caregiverEffectiveness, [me]: known };
  return out;
}
const mergeParents = (b: Parent[], m: Parent[], t: Parent[]) => t.map(p => {
  const was = b.find(x => x.id === p.id), is = m.find(x => x.id === p.id);
  if (!was || !is) return p;
  const moved = (k: 'stressLevel' | 'confidence' | 'knowledgeScore' | 'energy') => clamp(p[k] + is[k] - was[k], 0, 100);
  return { ...p, stressLevel: moved('stressLevel'), confidence: moved('confidence'), knowledgeScore: moved('knowledgeScore'), energy: moved('energy'), sleepDebtHours: Math.max(0, p.sleepDebtHours + is.sleepDebtHours - was.sleepDebtHours) };
});

/** Two people wrote on the same page: keep both. */
const mergeNote = (was: JournalEntry | undefined, mine: JournalEntry, theirs: JournalEntry | undefined): JournalEntry => {
  const a = theirs?.parentNotes?.trim(), b = mine.parentNotes?.trim();
  if (!theirs || !a || a === was?.parentNotes?.trim() || b?.includes(a)) return mine;
  if (!b || a.includes(b)) return theirs;
  return { ...mine, parentNotes: `${a}\n\n${b}` };
};

/**
 * Brings two phones together. `theirs` is what the service holds, `base` is the last copy both
 * had, and `mine` is this phone. Passing time only counts once, so on its own it never wins.
 * `mine: true` means the result has something the other phone still needs to hear about.
 */
export function merge(base: AppSavedData, mine: AppSavedData, theirs: AppSavedData): { save: AppSavedData; mine: boolean } {
  const new_ = mineOnly(base, mine, theirs);
  const me = mine.userProfile!.activeParentId;
  // Each phone stays its own person, with its own sound and units
  const settings: SimulationSettings = { ...mine.settings, simulatedTimeMs: theirs.settings.simulatedTimeMs, lastRealTimestampMs: theirs.settings.lastRealTimestampMs, compressionSchedule: theirs.settings.compressionSchedule };
  for (const k of SHARED_SETTINGS) if (!new_.settings.includes(k)) Object.assign(settings, { [k]: theirs.settings[k] });
  const profile = { ...theirs.userProfile!, activeParentId: theirs.parents.some(p => p.id === me) ? me : theirs.parents[0].id };
  const save: AppSavedData = { ...theirs, userProfile: profile, settings };
  if (!new_.any) return { save, mine: false };

  const { acts, notes, seenTo } = new_;
  const close = mine.settings.simulatedTimeMs - base.settings.simulatedTimeMs < APART;
  if (acts.length) {
    save.actionRecords = newest([...acts, ...theirs.actionRecords], MAX_ACTIONS);
    save.dayLogs = [...acts].reverse().reduce((logs, r: CareActionRecord) => accumulateAction(logs, Math.max(0, Math.floor((r.timestamp - theirs.baby!.birthTimestamp) / DAY)), r), theirs.dayLogs);
  }
  if (close) {
    save.parents = mergeParents(base.parents, mine.parents, theirs.parents);
    if (acts.length) {
      save.babyState = mergeState(base.babyState!, mine.babyState!, theirs.babyState!, me);
      save.baby = { ...theirs.baby!, ...(mine.baby!.personality && { personality: mine.baby!.personality }) };
    }
  } else if (acts.length && acts[0].timestamp > theirs.settings.simulatedTimeMs) {
    // This phone was out of signal and looked after the baby last, so the baby is as this phone left them
    save.babyState = mine.babyState; save.parents = mine.parents; save.milestones = mine.milestones.map(m => theirs.milestones.find(t => t.id === m.id && t.unlocked) ?? m);
    save.baby = mine.baby; settings.simulatedTimeMs = mine.settings.simulatedTimeMs; settings.lastRealTimestampMs = mine.settings.lastRealTimestampMs;
    const known = byId(theirs.events);
    save.events = newest([...theirs.events, ...mine.events.filter(e => e.timestamp > theirs.settings.simulatedTimeMs && e.source !== 'autopilot' && !known.has(e.id))], MAX_EVENTS);
  }
  const baby: Baby = { ...save.baby! };
  if (new_.life) baby.life = mergeLife(lifeOf(base.baby!), lifeOf(mine.baby!), lifeOf(theirs.baby!));
  else if (theirs.baby!.life) baby.life = theirs.baby!.life;
  const room = new_.room ? mine.baby!.room : theirs.baby!.room;
  if (room) baby.room = room; else delete baby.room;
  save.baby = baby;
  if (seenTo.length) { const done = byId(seenTo); save.events = save.events.map((e: SimulationEvent) => (e.resolved ? e : done.get(e.id) ?? e)); }
  if (notes.length) {
    const was = byId(base.journalEntries), out = byId(theirs.journalEntries), fresh: JournalEntry[] = [];
    for (const n of notes) { const m = mergeNote(was.get(n.id), n, out.get(n.id)); if (out.has(n.id)) out.set(n.id, m); else fresh.push(m); }
    save.journalEntries = [...fresh, ...out.values()];
  }
  return { save, mine: true };
}

const DID: Partial<Record<CareActionRecord['actionType'], (n: string) => string>> = {
  feed: n => `fed ${n}`, feed_solids: n => `gave ${n} something to eat`, burp: n => `winded ${n}`, change_diaper: () => 'changed a nappy', cuddle: n => `held ${n}`, rock: n => `rocked ${n}`,
  put_to_sleep: n => `put ${n} in the cot`, tummy_time: () => 'did some tummy time', bathe: n => `gave ${n} a bath`, play: n => `played with ${n}`, outing: n => `took ${n} out`, observe: n => `looked in on ${n}`, parent_break: () => 'sat down for ten minutes',
};
/** What the other parent did, in a sentence. Null if nothing. */
export function theyDid(records: CareActionRecord[], since: number, me: string, parents: Parent[], babyName: string): string | null {
  const theirs = records.filter(r => r.source === 'user' && r.performedByParentId !== me && r.timestamp > since && DID[r.actionType]);
  if (!theirs.length) return null;
  const who = parents.find(p => p.id === theirs[0].performedByParentId)?.name ?? 'The other phone';
  const tally = new Map<string, number>();
  for (const r of [...theirs].reverse()) { const t = DID[r.actionType]!(babyName); tally.set(t, (tally.get(t) ?? 0) + 1); }
  const said = [...tally].map(([t, n]) => (n === 1 ? t : n === 2 ? `${t} twice` : `${t} ${n} times`));
  return `${who} ${said.length > 1 ? `${said.slice(0, -1).join(', ')} and ${said[said.length - 1]}` : said[0]}.`;
}
