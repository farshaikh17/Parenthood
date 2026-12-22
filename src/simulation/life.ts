/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Baby, LifeSoFar } from '../types';

const NOTHING_YET: LifeSoFar = { moments: {}, foods: {}, seen: [], outings: 0, games: {} };

/** Saves from before 2.0 have no life record. */
export const lifeOf = (baby: Pick<Baby, 'life'>): LifeSoFar => baby.life ?? NOTHING_YET;

/** A steady number from words, so a baby's tastes never change between visits. */
export function steady(words: string): number {
  let h = 2166136261;
  for (const ch of words) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h / 4294967296;
}
