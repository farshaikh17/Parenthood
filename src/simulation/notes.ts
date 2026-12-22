/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { DayLog, JournalEntry } from '../types';
import { Keepsake } from '../scene/keepsakes';
import { getDayLog, summarizeDay } from './dayLog';

/** What the player wrote on the back of a picture. Kept as a diary entry, so old backups and new ones both hold it. */
const PREFIX = 'picture_';
export const isPictureNote = (e: JournalEntry) => e.id.startsWith(PREFIX);
export const pictureNote = (entries: JournalEntry[], id: string) => entries.find(e => e.id === PREFIX + id)?.parentNotes ?? '';

export function withPictureNote(entries: JournalEntry[], k: Keepsake & { day: number }, text: string, logs: DayLog[], date: string): JournalEntry[] {
  const words = text.trim(), rest = entries.filter(e => e.id !== PREFIX + k.id);
  if (!words) return rest;
  return [{
    id: PREFIX + k.id, dayNumber: k.day, simDateString: date, title: k.title, summary: '', reflection: '', educationalInsight: '',
    parentNotes: words, stats: summarizeDay(getDayLog(logs, k.day)), milestonesEarned: [],
  }, ...rest];
}
