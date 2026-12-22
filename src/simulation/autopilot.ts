/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Baby,
  BabyState,
  CareActionRecord,
  DayLog,
  Milestone,
  Parent,
  SimulationEvent,
  SimulationSettings,
  UserProfile
} from '../types';
import { SimulationEngine, makeId, recordTickEvents } from './engine';
import { accumulateAction, accumulateTickAcrossDays } from './dayLog';
import { applyCareEventOutcomes } from './eventOutcomes';
import { EVENT_NOTES } from '../content/copy';
import { isNighttimeHour } from './engine';
import { advanceDevelopmentalAge, DEFAULT_COMPRESSION_SCHEDULE } from './clock';

/**
 * AWAY POLICY (product decision: Option B)
 * ---------------------------------------
 * The baby keeps living while the app is closed. A bounded, deliberately imperfect
 * "autopilot" caregiver covers only baseline care (feed, change, burp, settle):
 *  - it reacts late (a need must persist for a while before it acts),
 *  - it never uses the caregiver-memory bonus and never improves the user's confidence,
 *  - it stops a short while before the user returns so there is a real current need,
 *  - but nobody hands over a baby who is beyond settling: that is seen to first,
 *  - every action it takes is logged with source 'autopilot' so the user can see it,
 *  - total catch-up is capped (settings.awayCatchupMaxSimHours).
 * In a two-parent household the autopilot is presented as the partner covering; in a
 * single-parent household it is labelled plainly as simulated baseline care.
 */

export interface AwayCatchupInput {
  baby: Baby;
  babyState: BabyState;
  parents: Parent[];
  userProfile: UserProfile | null;
  settings: SimulationSettings;
  events: SimulationEvent[];
  actionRecords: CareActionRecord[];
  milestones: Milestone[];
  dayLogs: DayLog[];
  /** Two phones share this baby, and neither was open: it can't have been one of the real parents. */
  shared?: boolean;
}

export interface AwayCatchupResult extends AwayCatchupInput {
  processedSimMs: number;
  autopilotSummary: { feeds: number; changes: number; burps: number; settles: number } | null;
}

export const AUTOPILOT_DEFAULTS = {
  /** Autopilot stops acting this many simulated minutes before the user returns. */
  handbackWindowMinutes: 25,
  /** Shorter than this, nobody took over: a glance at another app doesn't calm a baby. */
  properAbsenceMinutes: 60,
  /** A need must exceed its threshold for this long (sim minutes) before autopilot reacts. */
  reactionDelayMinutes: 20,
  thresholds: { hunger: 65, diaper: 60, gas: 45, sleepiness: 70 },
  /** Minimum sim minutes between autopilot actions (it is one tired adult, not a machine). */
  minGapMinutes: 12
};

export function computeRawElapsedSimMs(settings: SimulationSettings, nowRealMs: number): number {
  const lastReal = settings.lastRealTimestampMs ?? nowRealMs;
  const elapsedRealMs = Math.max(0, nowRealMs - lastReal);
  if (elapsedRealMs < 3000 || settings.isPaused) return 0;
  return elapsedRealMs * (settings.timeSpeed || 1);
}

export function computeElapsedSimMs(settings: SimulationSettings, nowRealMs: number): number {
  const raw = computeRawElapsedSimMs(settings, nowRealMs);
  const cap = (settings.awayCatchupMaxSimHours ?? 24) * 60 * 60 * 1000;
  return Math.min(raw, cap);
}

export function runAwayCatchup(input: AwayCatchupInput, nowRealMs: number): AwayCatchupResult {
  const totalSimMs = computeElapsedSimMs(input.settings, nowRealMs);
  if (totalSimMs <= 0) {
    return { ...input, processedSimMs: 0, autopilotSummary: null };
  }
  // Beyond the cap we don't simulate every minute, but the baby still grew and the clock still moved:
  // developmental age and the care clock advance for the skipped stretch so the journey stays on schedule.
  const rawSimMs = computeRawElapsedSimMs(input.settings, nowRealMs);
  const skippedMs = Math.max(0, rawSimMs - totalSimMs);

  const cfg = AUTOPILOT_DEFAULTS;
  const autopilotOn = input.settings.awayAutopilotEnabled !== false;
  const activeParentId = input.userProfile?.activeParentId || input.parents[0]?.id || 'parent_primary';
  const isTwoParent = !input.shared && input.userProfile?.householdType === 'two_parent' && input.parents.length >= 2;
  // Whoever is actually on duty while the user is away: the partner in a two-parent home, otherwise nobody
  // (simulated baseline care). The user rests either way, so the tick must not drain them as if they were up.
  const onDutyParentId = isTwoParent
    ? (input.parents.find(p => p.id !== activeParentId)?.id ?? activeParentId)
    : 'autopilot';

  let baby = input.baby;
  let state = input.babyState;
  let parents = input.parents;
  let events = input.events;
  let actions = input.actionRecords;
  let milestones = input.milestones;
  let dayLogs = input.dayLogs;
  let settings = { ...input.settings };
  if (skippedMs > 0) {
    baby = { ...baby, developmentalAgeDays: advanceDevelopmentalAge(baby.developmentalAgeDays ?? 0, skippedMs, settings.compressionSchedule || DEFAULT_COMPRESSION_SCHEDULE) };
    settings = { ...settings, simulatedTimeMs: settings.simulatedTimeMs + skippedMs };
  }

  const stepMs = 5 * 60 * 1000; // 5 simulated minutes per step
  let processed = 0;
  let minutesOverThreshold = { hunger: 0, diaper: 0, gas: 0, sleepiness: 0 };
  let minutesSinceLastAutopilot = cfg.minGapMinutes;
  /** Seen to just before the handover. Nobody gives a second bottle ten minutes after the first. */
  const lastThings = new Set<string>();
  const summary = { feeds: 0, changes: 0, burps: 0, settles: 0 };

  const act = (action: string) => {
    const params = action === 'feed' ? { amountMl: baby.currentWeightGrams > 4500 ? 120 : 75 } : {};
    const ageDays = Math.max(0, Math.floor((settings.simulatedTimeMs - baby.birthTimestamp) / 86400000));
    const applied = SimulationEngine.applyAction(action, baby, state, parents, activeParentId, settings, params, { source: 'autopilot' });
    events = applyCareEventOutcomes(events, state, applied.nextState, applied.record);
    state = applied.nextState;
    parents = applied.nextParents;
    baby = applied.nextBaby;
    actions = [applied.record, ...actions];
    dayLogs = accumulateAction(dayLogs, ageDays, applied.record);
    if (action === 'feed') summary.feeds++;
    else if (action === 'change_diaper') summary.changes++;
    else if (action === 'burp') summary.burps++;
    else summary.settles++;
  };

  while (processed < totalSimMs) {
    const delta = Math.min(stepMs, totalSimMs - processed);
    const deltaMin = delta / 60000;
    const tick = SimulationEngine.tick(baby, state, parents, onDutyParentId, settings, delta, events, milestones);
    dayLogs = accumulateTickAcrossDays(dayLogs, baby.birthTimestamp, settings.simulatedTimeMs, delta, state, tick.nextState, tick.nextParents, tick.newEvents);
    baby = tick.nextBaby;
    state = tick.nextState;
    parents = tick.nextParents;
    events = recordTickEvents(tick.newEvents, events);
    milestones = tick.updatedMilestones;
    settings = { ...settings, simulatedTimeMs: settings.simulatedTimeMs + delta };
    processed += delta;
    minutesSinceLastAutopilot += deltaMin;

    // Track how long each need has persisted above its threshold
    minutesOverThreshold = {
      hunger: state.hunger > cfg.thresholds.hunger ? minutesOverThreshold.hunger + deltaMin : 0,
      diaper: state.diaperSoiled > cfg.thresholds.diaper ? minutesOverThreshold.diaper + deltaMin : 0,
      gas: state.gasDiscomfort > cfg.thresholds.gas ? minutesOverThreshold.gas + deltaMin : 0,
      sleepiness: (!state.isSleeping && state.sleepiness > cfg.thresholds.sleepiness) ? minutesOverThreshold.sleepiness + deltaMin : 0
    };

    const remainingMin = (totalSimMs - processed) / 60000;
    const inHandbackWindow = remainingMin <= cfg.handbackWindowMinutes;
    if (autopilotOn && inHandbackWindow && totalSimMs >= cfg.properAbsenceMinutes * 60000) {
      // Worst need first, and only until the meltdown is over: whatever is left is the user's to work out
      for (let tries = 0; tries < 4 && state.mood === 'inconsolable'; tries++) {
        const worst = [
          { action: 'feed', over: state.hunger - 55 },
          { action: 'change_diaper', over: (state.diaperSoiled - 45) * 0.6 },
          { action: 'burp', over: (state.gasDiscomfort - 20) * 0.5 },
          { action: 'cuddle', over: state.isSleeping ? 0 : state.sleepiness - 70 }
        ].filter(n => n.over > 0 && !lastThings.has(n.action)).sort((a, b) => b.over - a.over)[0]?.action ?? 'cuddle';
        lastThings.add(worst);
        act(worst);
      }
    }
    if (!autopilotOn || inHandbackWindow || minutesSinceLastAutopilot < cfg.minGapMinutes) continue;

    // Pick at most one baseline action, in priority order
    let action: string | null = null;
    if (minutesOverThreshold.hunger >= cfg.reactionDelayMinutes) action = 'feed';
    else if (minutesOverThreshold.diaper >= cfg.reactionDelayMinutes) action = 'change_diaper';
    else if (minutesOverThreshold.gas >= cfg.reactionDelayMinutes) action = 'burp';
    else if (minutesOverThreshold.sleepiness >= cfg.reactionDelayMinutes) action = state.hunger > 60 || state.gasDiscomfort > 55 ? 'cuddle' : 'put_to_sleep';

    if (!action) continue;

    act(action);
    minutesSinceLastAutopilot = 0;

    // A caregiver burps straight after a feed, and settles a drowsy baby in the same sitting
    if (action === 'feed') {
      if (state.gasDiscomfort > 35) {
        act('burp');
      }
      const nightNow = isNighttimeHour(new Date(settings.simulatedTimeMs).getHours(), settings);
      if (!state.isSleeping && (state.sleepiness > 50 || nightNow)) {
        act('cuddle');
      }
    }
  }

  // Away time costs the household something: modest stress, and in a two-parent
  // household the partner (not the user) absorbs the energy cost.
  const awayHours = totalSimMs / 3600000;
  const totalAuto = summary.feeds + summary.changes + summary.burps + summary.settles;
  parents = parents.map(p => {
    const isActive = p.id === activeParentId;
    if (isTwoParent && !isActive) {
      return { ...p, energy: Math.max(0, p.energy - Math.min(30, totalAuto * 4)), stressLevel: Math.min(100, p.stressLevel + Math.min(20, totalAuto * 2)) };
    }
    if (!isTwoParent && isActive) {
      return { ...p, stressLevel: Math.min(100, p.stressLevel + Math.min(15, awayHours * 1.5)) };
    }
    return p;
  });

  const ageDaysNow = Math.max(0, Math.floor((settings.simulatedTimeMs - baby.birthTimestamp) / 86400000));
  const who = isTwoParent
    ? `${parents.find(p => p.id !== activeParentId)?.name || 'Your partner'} (simulated)`
    : input.shared ? 'A neighbour (simulated)' : 'Simulated baseline care';
  // The whole time away, not just the part simulated minute by minute
  const goneHours = rawSimMs / 3600000;
  const some = (n: number, one: string) => (n ? [`${n} ${one}${n === 1 ? '' : 's'}`] : []);
  const did = [...some(summary.feeds, 'feed'), ...some(summary.changes, 'nappy change'), ...some(summary.burps, 'burp'), ...some(summary.settles, 'settle')];
  const didText = did.length > 1 ? `${did.slice(0, -1).join(', ')} and ${did[did.length - 1]}` : did[0];
  const hoursLabel = goneHours >= 48
    ? `About ${Math.round(goneHours / 24)} days`
    : goneHours >= 1 ? `${Math.round(goneHours * 2) / 2} hour${Math.round(goneHours * 2) / 2 === 1 ? '' : 's'}` : `${Math.round(goneHours * 60)} minutes`;
  const summaryEvent: SimulationEvent = {
    id: makeId('away', settings.simulatedTimeMs),
    timestamp: settings.simulatedTimeMs,
    dayNumber: ageDaysNow,
    type: 'away_summary',
    source: 'autopilot',
    title: 'While you were away',
    description: autopilotOn
      ? `${hoursLabel} passed.${skippedMs > 3600000 ? ' Only the last day is shown in detail.' : ''} ${who} ${didText ? `handled ${didText}` : `kept an eye on ${baby.name}`}. ${baby.name} is yours again now.`
      : `${hoursLabel} passed with no care while you were away.`,
    educationalNote: EVENT_NOTES.away_summary.body,
    severity: 'info',
    resolved: true,
    resolvedAt: settings.simulatedTimeMs
  };
  // A brief tab switch is not an absence worth a timeline entry
  if (totalSimMs >= 10 * 60 * 1000 || totalAuto > 0) events = [summaryEvent, ...events];

  return {
    baby,
    babyState: state,
    parents,
    userProfile: input.userProfile,
    settings: { ...settings, lastRealTimestampMs: nowRealMs },
    events,
    actionRecords: actions,
    milestones,
    dayLogs,
    processedSimMs: totalSimMs,
    autopilotSummary: autopilotOn ? summary : null
  };
}
