/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** What's happening beyond the window. Made up, but the same whenever you look at the same time. */
export type Weather = 'clear' | 'cloud' | 'rain' | 'snow';
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

const roll = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

const SOUTH = /^(Australia|Antarctica)\/|^Pacific\/(Auckland|Chatham|Fiji|Tongatapu|Noumea)|^America\/(Argentina|Buenos_Aires|Sao_Paulo|Santiago|Montevideo|Asuncion|La_Paz|Lima)|^Africa\/(Johannesburg|Harare|Maputo|Windhoek|Gaborone|Lusaka)|^Indian\/(Antananarivo|Mauritius|Reunion)/;
/** Guessed from the time zone's name, on the device. Nothing asks where the player is. */
export const isSouthern = (zone = Intl.DateTimeFormat().resolvedOptions().timeZone) => SOUTH.test(zone ?? '');

export function seasonAt(ms: number, south = isSouthern()): Season {
  const m = (new Date(ms).getMonth() + (south ? 6 : 0)) % 12;
  return m < 2 || m === 11 ? 'winter' : m < 5 ? 'spring' : m < 8 ? 'summer' : 'autumn';
}

/** Weather lasts three hours at a time. In winter most of the rain comes down as snow. */
export function weatherAt(ms: number, season: Season = seasonAt(ms)): Weather {
  const r = roll(Math.floor(ms / 10_800_000));
  return r < 0.55 ? 'clear' : r < 0.78 ? 'cloud' : season === 'winter' && r > 0.84 ? 'snow' : 'rain';
}

/** The cat from next door turns up for an hour now and then. It doesn't care for rain, or for snow. */
export const catAt = (ms: number) => ['clear', 'cloud'].includes(weatherAt(ms)) && roll(Math.floor(ms / 3_600_000) + 9000) < 0.3;
