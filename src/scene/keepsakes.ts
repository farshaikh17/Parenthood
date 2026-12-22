/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Baby, DayLog, Milestone } from '../types';
import { MILESTONE_NOTES } from '../content/copy';

/** A picture for the wall and the book. Derived from the day logs and milestones, never stored. */
export interface Keepsake {
  id: string;
  title: string;
  caption: string;
  note?: string;
  /** Care day it happened on (0-based), or null if it hasn't happened yet. */
  day: number | null;
}

const DAY = 86_400_000;

export function keepsakes(baby: Baby, logs: DayLog[], milestones: Milestone[]): Keepsake[] {
  const firstDay = (test: (d: DayLog) => boolean) => {
    const days = logs.filter(test).map(d => d.dayNumber);
    return days.length ? Math.min(...days) : null;
  };
  const lastDay = logs.reduce((m, d) => Math.max(m, d.dayNumber), 0);
  const n = baby.name;
  return [
    { id: 'first_feed', title: 'First feed', caption: 'Nobody quite knew what they were doing. It worked.', day: firstDay(d => d.feeds > 0) },
    { id: 'first_change', title: 'First nappy change', caption: 'One down. A few hundred to go.', day: firstDay(d => d.diaperChanges > 0) },
    { id: 'first_sleep', title: 'First sleep', caption: `${n} drifted off, and you stood there watching.`, day: firstDay(d => d.sleepMinutes >= 5) },
    { id: 'first_night', title: 'First night waking', caption: 'Up in the dark together.', day: firstDay(d => d.nightWakings > 0) },
    { id: 'one_week', title: 'One week together', caption: 'Seven days. You both made it.', day: lastDay >= 7 ? 7 : null },
    { id: 'first_outing', title: 'First time out', caption: 'It took fifty minutes to leave the house and ten to walk round the block.', day: baby.life?.firstOutingDay ?? null },
    ...milestones.map(m => ({
      id: m.id, title: m.title, caption: m.description, note: MILESTONE_NOTES[m.id] || m.educationalInsight || undefined,
      day: m.unlocked ? Math.max(0, Math.floor(((m.unlockedAtTimestamp ?? baby.birthTimestamp) - baby.birthTimestamp) / DAY)) : null,
    })),
  ];
}

export const collected = (list: Keepsake[]) =>
  list.filter((k): k is Keepsake & { day: number } => k.day !== null).sort((a, b) => a.day - b.day);
