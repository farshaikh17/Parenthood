/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Baby, DayLog } from '../types';
import { ensurePersonality } from './personality';

/**
 * WHAT YOU'VE LEARNED ABOUT YOUR BABY
 * Each baby has hidden traits. They are revealed only once the recorded care could
 * plausibly have shown them. Derived from the day logs, never stored.
 */
export interface Discovery {
  id: string;
  title: string;
  /** Null until learned. */
  finding: string | null;
  /** How to find out, shown until learned. */
  hint: string;
  /** 0 to 1 */
  progress: number;
}

export function discoveries(baby: Baby, logs: DayLog[]): Discovery[] {
  const p = ensurePersonality(baby);
  const n = baby.name;
  const sum = (f: (d: DayLog) => number) => logs.reduce((t, d) => t + f(d), 0);
  const days = logs.length;
  const make = (id: string, title: string, have: number, need: number, hint: string, finding: string): Discovery => {
    const progress = Math.max(0, Math.min(1, have / need));
    return { id, title, hint, progress, finding: progress >= 1 ? finding : null };
  };
  return [
    make('voice', 'Their cry', sum(d => d.cryingMinutes), 10, `You'll know it once ${n} has had a proper cry.`,
      { gentle: `${n}'s cry is a soft one. It's easy to miss from another room.`, moderate: `${n} cries in bursts, with a breath in between.`,
        loud: `${n} has a big voice and isn't shy with it.`, piercing: `${n}'s cry goes straight through walls.` }[p.cryIntensity]),
    make('appetite', 'Their appetite', sum(d => d.feeds), 8, `Give ${n} a few more feeds to see a pattern.`,
      p.hungerTolerance > 1.08 ? `${n} can go a good while between feeds.` : p.hungerTolerance < 0.92 ? `${n} gets hungry fast. Little and often.` : `${n} gets hungry at a steady, middling pace.`),
    make('settling', 'Being comforted', sum(d => d.userActions), 15, `Keep looking after ${n} and you'll see how easily they calm.`,
      p.soothability > 1.08 ? `${n} calms quickly once someone's there.` : p.soothability < 0.92 ? `${n} takes a lot of calming. It isn't you.` : `${n} calms with a bit of time and patience.`),
    make('sleep', 'Their sleep', sum(d => d.sleepMinutes), 1200, `You'll know after about a day's worth of sleep.`,
      p.sleepCycleFactor > 1.08 ? `${n} sleeps in long stretches, for a baby.` : p.sleepCycleFactor < 0.92 ? `${n} is a catnapper: short sleeps, many of them.` : `${n} sleeps in ordinary, middling stretches.`),
    make('senses', 'Noise and light', sum(d => d.nightWakings), 4, `A few broken nights will tell you.`,
      p.sensitivity > 0.6 ? `${n} notices everything. A creaky floor is enough.` : p.sensitivity < 0.35 ? `${n} sleeps through most noise.` : `${n} stirs at loud noises but not small ones.`),
    make('company', 'Company', days, 5, `Spend five days together to find out.`,
      p.sociability > 0.6 ? `${n} loves a face up close.` : p.sociability < 0.4 ? `${n} likes to look around quietly, in their own time.` : `${n} enjoys company, then needs a rest from it.`),
    make('habit', 'Falling asleep', days, 7, `Habits take about a week to show.`,
      p.heldToSleepHabit - p.settleInCotSkill > 12 ? `${n} has got used to falling asleep in your arms.` : p.settleInCotSkill - p.heldToSleepHabit > 12 ? `${n} is learning to drift off in the cot.` : `${n} falls asleep in arms or in the cot, no strong preference yet.`),
  ];
}
