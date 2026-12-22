/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** Traditional tunes and one by Brahms (1868), all out of copyright. Notes are [MIDI number, beats]; 0 is a rest. */
export interface Song { id: string; title: string; beatSeconds: number; notes: [number, number][]; /** One low note per bar, after the pickup. */ bass: number[]; pickup: number; bar: number }

const twinkleA: [number, number][] = [[72, 1], [72, 1], [79, 1], [79, 1], [81, 1], [81, 1], [79, 2], [77, 1], [77, 1], [76, 1], [76, 1], [74, 1], [74, 1], [72, 2]];
const twinkleB: [number, number][] = [[79, 1], [79, 1], [77, 1], [77, 1], [76, 1], [76, 1], [74, 2]];
const clairA: [number, number][] = [[72, 1], [72, 1], [72, 1], [74, 1], [76, 2], [74, 2], [72, 1], [76, 1], [74, 1], [74, 1], [72, 4]];

export const SONGS: Song[] = [
  {
    id: 'brahms', title: "Brahms' Lullaby", beatSeconds: 0.72, pickup: 1, bar: 3,
    notes: [
      [76, .5], [76, .5], [79, 1.5], [76, .5], [76, 1], [79, 2], [76, .5], [79, .5], [84, 1], [83, 1.5], [81, .5], [81, 1], [79, 1], [74, .5], [76, .5],
      [77, 1], [74, 1], [74, .5], [76, .5], [77, 2], [74, .5], [77, .5], [83, .5], [81, .5], [79, 1], [83, 1], [84, 2], [72, .5], [72, .5],
      [84, 2], [81, .5], [77, .5], [79, 2], [76, .5], [72, .5], [77, 1], [79, 1], [81, 1], [79, 2], [72, .5], [72, .5],
      [84, 2], [81, .5], [77, .5], [79, 2], [76, .5], [72, .5], [77, 1], [76, 1], [74, 1], [72, 2],
    ],
    bass: [48, 48, 48, 48, 43, 43, 43, 48, 53, 48, 43, 48, 53, 48, 43, 48],
  },
  {
    id: 'twinkle', title: 'Twinkle, Twinkle', beatSeconds: 0.62, pickup: 0, bar: 4,
    notes: [...twinkleA, ...twinkleB, ...twinkleB, ...twinkleA],
    bass: [48, 53, 53, 43, 48, 43, 48, 43, 48, 53, 53, 43],
  },
  {
    id: 'clair', title: 'Au clair de la lune', beatSeconds: 0.6, pickup: 0, bar: 4,
    notes: [...clairA, ...clairA, [74, 1], [74, 1], [74, 1], [74, 1], [69, 2], [69, 2], [74, 1], [72, 1], [71, 1], [69, 1], [67, 4], ...clairA],
    bass: [48, 43, 43, 48, 48, 43, 43, 48, 43, 53, 43, 43, 48, 43, 43, 48],
  },
];

export const songBeats = (s: Song) => s.notes.reduce((t, [, b]) => t + b, 0);
