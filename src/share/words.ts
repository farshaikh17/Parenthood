/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

const NOW: Record<string, (who: string, n: string) => string> = {
  feed: (w, n) => `${w} is feeding ${n}.`, nurse: (w, n) => `${w} is feeding ${n}.`, feed_solids: (w, n) => `${w} is giving ${n} something to eat.`, burp: (w, n) => `${w} has ${n} over a shoulder.`,
  change_diaper: w => `${w} is doing the nappy.`, cuddle: (w, n) => `${w} is holding ${n}.`, put_to_sleep: (w, n) => `${w} is putting ${n} down.`, tummy_time: w => `${w} is on the floor, doing tummy time.`,
  bathe: (w, n) => `${w} is giving ${n} a bath.`, play: (w, n) => `${w} and ${n} are playing.`, outing: (w, n) => `${w} has taken ${n} out.`,
};
/** What the other parent is busy with, or null if it doesn't involve the baby. */
export const busyWith = (doing: string | null | undefined, who: string, baby: string) => (doing && NOW[doing] ? NOW[doing](who, baby) : null);
/** While these happen the baby isn't on the mat or in the cot. */
export const elsewhere = (doing: string | null | undefined) => ['feed', 'nurse', 'burp', 'cuddle', 'bathe', 'outing'].includes(doing ?? '');
