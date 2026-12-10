/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BabyState, CareActionRecord, SimulationEvent } from '../types';

/**
 * Acknowledgement dismisses the alert without a measured resolution time.
 * Keeping the existing v1 shape also keeps old strict backup readers working.
 * Earlier versions always wrote resolvedAt when setting resolvedBy to user.
 */
export function acknowledgeEvent(event: SimulationEvent): SimulationEvent {
  if (event.resolved) return event;
  const { resolvedAt, ...unmeasured } = event;
  void resolvedAt;
  return { ...unmeasured, resolved: true, resolvedBy: 'user' };
}

export function isAcknowledgementOnly(event: SimulationEvent): boolean {
  return event.resolved && event.resolvedBy === 'user' && event.resolvedAt === undefined;
}

export function wasActuallyResolved(event: SimulationEvent): boolean {
  return event.resolved && !isAcknowledgementOnly(event);
}

export function applyCareEventOutcomes(
  events: SimulationEvent[],
  before: BabyState,
  after: BabyState,
  care: CareActionRecord,
): SimulationEvent[] {
  if (care.effectiveness === 'ineffective') return events;
  // These outcomes come from state changes, never from the action label alone.
  const fed = (care.actionType === 'feed' || care.actionType === 'feed_solids')
    && after.hunger < before.hunger && after.hunger <= 60;
  const changed = care.actionType === 'change_diaper'
    && (before.diaperSoiled > 0 || before.diaperType !== 'clean')
    && after.diaperType === 'clean' && after.diaperSoiled === 0;
  const settled = !before.isSleeping && after.isSleeping;
  if (!fed && !changed && !settled) return events;

  const handled = new Set<SimulationEvent['type']>();
  // The timeline is newest-first. One action can address multiple different
  // needs, but should not retroactively close multiple episodes of one kind.
  return events.map(event => {
    if (event.resolved || handled.has(event.type) || event.timestamp > care.timestamp) return event;
    const met = (event.type === 'hunger_cue' && fed) ||
      (event.type === 'diaper_blowout' && changed) ||
      (settled && (event.type === 'night_waking' || event.type === 'sleep_regression' ||
        event.type === 'crying_spell' || event.type === 'evening_fussiness'));
    if (!met) return event;
    handled.add(event.type);
    return { ...event, resolved: true, resolvedAt: care.timestamp, resolvedBy: care.source };
  });
}
