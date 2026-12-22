/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** What a two-year-old says when you say hello. */
const SAYS: { until: number; lines: ((s: string, n: string) => string)[] }[] = [
  { until: 56, lines: [
    (s, n) => `${s} is watching ${n}. "Does it do anything else?"`,
    s => `${s} would like it known that they can jump.`,
    (s, n) => `"Shhh," says ${s}, at the top of their voice. "${n} is sleeping."`,
    s => `${s} has brought you a shoe. Thank you, ${s}.`,
  ] },
  { until: 182, lines: [
    (s, n) => `${s} is explaining colours to ${n}. Most of them are blue.`,
    (s, n) => `"${n} likes me best," says ${s}. It is hard to argue.`,
    s => `${s} asks for a story. The same story. Yes, that one.`,
    (s, n) => `${s} pulls a face. ${n} thinks it's the best thing anyone has ever done.`,
  ] },
  { until: Infinity, lines: [
    (s, n) => `${s} has moved everything they own up one shelf. ${n} is looking at the shelf.`,
    (s, n) => `"No, ${n}. That's MINE." A pause. "You can hold it."`,
    s => `${s} would like to know if they were ever that small. You say yes. They don't believe you.`,
    (s, n) => `${s} is teaching ${n} to jump. This is some way off.`,
  ] },
];
/** Which of the lines above are true of a sleeping baby, and of one who is awake. */
const ASLEEP = [[0, 1, 2, 3], [1, 2], [0, 2]], AWAKE = [[0, 1, 3], [0, 1, 2, 3], [0, 1, 2, 3]];
export const siblingSays = (sibling: string, baby: string, ageDays: number, turn: number, asleep: boolean) => {
  const age = SAYS.findIndex(x => ageDays < x.until), all = SAYS[age].lines;
  // Nothing about what the baby is doing that the baby isn't
  const lines = all.filter((_, i) => (asleep ? ASLEEP : AWAKE)[age].includes(i));
  return lines[turn % lines.length](sibling, baby);
};
