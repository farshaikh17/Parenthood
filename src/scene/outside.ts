/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** What's happening beyond the window. Made up, but the same whenever you look at the same time. */
export type Weather = 'clear' | 'cloud' | 'rain';

const roll = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/** Weather lasts three hours at a time. */
export function weatherAt(ms: number): Weather {
  const r = roll(Math.floor(ms / 10_800_000));
  return r < 0.55 ? 'clear' : r < 0.78 ? 'cloud' : 'rain';
}

/** The cat from next door turns up for an hour now and then. It doesn't care for rain. */
export const catAt = (ms: number) => weatherAt(ms) !== 'rain' && roll(Math.floor(ms / 3_600_000) + 9000) < 0.3;
