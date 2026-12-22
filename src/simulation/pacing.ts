/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Baby, BabyState, CareActionRecord } from '../types';
import { isCrying, isNightAt } from './sleep';

const HOUR = 3_600_000;

interface Now { baby: Baby; state: BabyState; records: CareActionRecord[]; now: number; parentId: string }

/**
 * Things that make no sense at this moment, and why. Null when there's nothing to stop you.
 * Everything a baby needs is always allowed; this is for the extras.
 */
export function notNow(kind: string, { baby, state, records, now, parentId }: Now): string | null {
  const n = baby.name;
  const since = (type: string, mine = false) => {
    const last = records.find(r => r.actionType === type && r.source !== 'autopilot' && r.effectiveness !== 'ineffective' && (!mine || r.performedByParentId === parentId));
    return last ? now - last.timestamp : Infinity;
  };
  switch (kind) {
    case 'put_to_sleep': return state.isSleeping ? `${n} is asleep in the cot already. You leave well alone.` : null;
    case 'play': return state.isSleeping ? `${n} is asleep. Play later.` : isCrying(state.mood) ? `${n} is too upset to play. Something else first.` : null;
    case 'outing':
      return !state.isSleeping && isCrying(state.mood) ? `${n} is too upset to go anywhere yet.`
        : since('outing') < 3 * HOUR ? "You've only just got everyone's coats off. Go out again later." : null;
    case 'bathe':
      return state.isSleeping ? `${n} is asleep. The bath can wait.`
        : since('bathe') < 6 * HOUR ? `${n} is still clean from the last one. One bath goes a long way.` : null;
    case 'tummy_time':
      return state.isSleeping ? `${n} is asleep. Tummy time is only for when they're awake and watched.`
        : since('tummy_time') < HOUR ? `${n} has done their exercises. Little and often. Try again in a while.` : null;
    case 'feed_solids':
      return state.isSleeping ? `${n} is asleep. Food will keep.` : isNightAt(now) ? "It's the middle of the night. The kitchen is shut. Milk, if anything." : null;
    case 'parent_break': return since('parent_break', true) < HOUR ? "You've just sat down once. Give it an hour, or hand over to someone if you can." : null;
    default: return null;
  }
}

/** What to call a meal at this hour. */
export const mealAt = (hour: number) => (hour < 11 ? 'breakfast' : hour < 15 ? 'lunch' : 'tea');
