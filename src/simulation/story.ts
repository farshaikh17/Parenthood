/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { JourneyReport } from './report';

/**
 * The journey story is computed from the retained local records and works offline.
 */
export function buildFactualStory(r: JourneyReport): string[] {
  const p: string[] = [];
  const { totals, careDays } = r;
  const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  p.push(
    `${r.babyName} is ${r.developmentalAgeLabel} in the simulation. Across ${count(careDays, 'day', 'days')} with records, ` +
    `the simulation logged ${count(totals.feeds, 'feed', 'feeds')}, ${count(totals.diaperChanges, 'nappy change', 'nappy changes')}, ` +
    `and ${count(totals.nightWakings, 'night waking', 'night wakings')}. ` +
    `Player care actions: ${totals.userActions}. Simulated caregiver actions: ${totals.autopilotActions}. ` +
    `${r.babyName} slept about ${count(totals.sleepHours, 'hour', 'hours')} and cried for about ${count(totals.cryingHours, 'hour', 'hours')} of that recorded time.`
  );
  if (r.milestonesReached.length) {
    p.push(`Along the way: ${r.milestonesReached.join(', ').toLowerCase()}.`);
  }
  if (r.memory.length) p.push(r.memory.join(' '));
  if (r.strengths.length) p.push(`What went well — ${r.strengths.join(' ')}`);
  if (r.challenges.length) p.push(`What was hard — ${r.challenges.join(' ')}`);
  if (r.patterns.length) p.push(`Patterns in this simulation — ${r.patterns.join(' ')}`);
  p.push(
    'None of this is a grade. The simulation compressed six months into weeks and left out most of what makes real ' +
    'babies hard and wonderful. What it can show is how it felt to be needed at 3 am, to hand over, to come back. ' +
    'Real babies vary, and so do real parents.'
  );
  return p;
}
