/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Turns a dragging finger into rocking. Only slow, even sways settle the baby.
 * Anything quick counts for nothing: a baby is never shaken, not even here.
 */
export interface Rocking { lean: number; direction: -1 | 0 | 1; turnedAt: number; turnedLean: number; calm: number; tooFast: boolean }

export const stillness = (): Rocking => ({ lean: 0, direction: 0, turnedAt: 0, turnedLean: 0, calm: 0, tooFast: false });

const GENTLE_MS = 550, SLOW_MS = 3500, SMALLEST = 0.3;
export const SWAYS_TO_SETTLE = 8;

/** lean runs from -1 to 1. calm fills from 0 to 1. */
export function sway(r: Rocking, lean: number, at: number): Rocking {
  const to = Math.max(-1, Math.min(1, lean)), step = to - r.lean;
  if (Math.abs(step) < 0.012) return r;
  const direction = step > 0 ? 1 : -1;
  if (r.direction === 0) return { ...r, lean: to, direction, turnedAt: at, turnedLean: r.lean };
  if (direction === r.direction) return { ...r, lean: to };
  // The finger has turned back: that was one sway
  const took = at - r.turnedAt, width = Math.abs(r.lean - r.turnedLean);
  const next: Rocking = { ...r, lean: to, direction, turnedAt: at, turnedLean: r.lean };
  if (width < SMALLEST) return next;
  if (took < GENTLE_MS) return { ...next, tooFast: true };
  if (took > SLOW_MS) return { ...next, tooFast: false };
  return { ...next, tooFast: false, calm: Math.min(1, r.calm + 1 / SWAYS_TO_SETTLE) };
}
