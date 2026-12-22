/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Baby, BabyAppearance } from '../types';

export const SKIN_TONES: Record<BabyAppearance['skin'], { label: string; base: string; shade: string; blush: string }> = {
  porcelain: { label: 'Very light', base: '#fbdcc8', shade: '#efbfa3', blush: '#f29a8e' },
  sand: { label: 'Light', base: '#f0c39c', shade: '#dca277', blush: '#e5836f' },
  honey: { label: 'Medium', base: '#d79c68', shade: '#bb7d4c', blush: '#cf6a55' },
  chestnut: { label: 'Brown', base: '#a56a41', shade: '#87522f', blush: '#b4513f' },
  cocoa: { label: 'Dark brown', base: '#744629', shade: '#5a341d', blush: '#96443a' },
};

export const HAIR_COLOURS: Record<BabyAppearance['hairColour'], { label: string; fill: string }> = {
  black: { label: 'Black', fill: '#2a1f24' },
  brown: { label: 'Brown', fill: '#5d3a26' },
  copper: { label: 'Red', fill: '#b9562b' },
  fair: { label: 'Blond', fill: '#dcb263' },
};

export const HAIR_STYLES: Record<BabyAppearance['hair'], string> = {
  fuzz: 'Soft fuzz', tuft: 'One tuft', curls: 'Curls', fringe: 'Full head',
};

export const OUTFITS: Record<BabyAppearance['outfit'], { label: string; base: string; shade: string }> = {
  marigold: { label: 'Yellow', base: '#f7c255', shade: '#dd9f35' },
  sky: { label: 'Blue', base: '#7db7e8', shade: '#5993c9' },
  leaf: { label: 'Green', base: '#84c597', shade: '#5fa277' },
  berry: { label: 'Pink', base: '#ee8fa5', shade: '#d06a84' },
};

const keys = <T extends string>(o: Record<T, unknown>) => Object.keys(o) as T[];
export const SKIN_KEYS = keys(SKIN_TONES);
export const HAIR_COLOUR_KEYS = keys(HAIR_COLOURS);
export const HAIR_STYLE_KEYS = keys(HAIR_STYLES);
export const OUTFIT_KEYS = keys(OUTFITS);

export function randomAppearance(rnd: () => number = Math.random): BabyAppearance {
  const pick = <T,>(list: T[]) => list[Math.min(list.length - 1, Math.floor(rnd() * list.length))];
  return { skin: pick(SKIN_KEYS), hair: pick(HAIR_STYLE_KEYS), hairColour: pick(HAIR_COLOUR_KEYS), outfit: pick(OUTFIT_KEYS) };
}

/** Saves from before 1.1 have no appearance: derive a stable one from the baby's id. */
export function appearanceOf(baby: Pick<Baby, 'id' | 'appearance'>): BabyAppearance {
  if (baby.appearance) return baby.appearance;
  let h = 7;
  for (const ch of baby.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return randomAppearance(() => {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    return h / 4294967296;
  });
}
