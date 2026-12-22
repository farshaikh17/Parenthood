/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Baby } from '../types';
import { lifeOf, steady } from '../simulation/life';

/**
 * TASTES
 * Every baby has their own, and most dislikes wear off with patience. Foods follow the NHS
 * guidance cited in copy.ts: nothing with honey, added salt or sugar, and no whole nuts.
 */
export interface Food { id: string; label: string; colour: string; from: number; care?: string }

const ALLERGEN = 'Can cause an allergic reaction in some babies: with a real baby, a very small amount, and nothing else new that day.';
export const FOODS: Food[] = [
  { id: 'sweet_potato', label: 'Sweet potato', colour: '#e8762c', from: 180 },
  { id: 'carrot', label: 'Carrot', colour: '#f39a35', from: 180 },
  { id: 'avocado', label: 'Avocado', colour: '#8db75a', from: 180 },
  { id: 'porridge', label: 'Porridge', colour: '#e3c48f', from: 180 },
  { id: 'banana', label: 'Banana', colour: '#f7d768', from: 190 },
  { id: 'broccoli', label: 'Broccoli', colour: '#4f9a5b', from: 190 },
  { id: 'yoghurt', label: 'Plain yoghurt', colour: '#fbf6ea', from: 200, care: ALLERGEN },
  { id: 'lentils', label: 'Lentils', colour: '#c98a3c', from: 210 },
  { id: 'egg', label: 'Well-cooked egg', colour: '#ffd34e', from: 220, care: ALLERGEN },
  { id: 'toast', label: 'Toast fingers', colour: '#c68f55', from: 240, care: ALLERGEN },
  { id: 'fish', label: 'Flaked fish', colour: '#f2b5a0', from: 260, care: ALLERGEN },
  { id: 'peas', label: 'Squashed peas', colour: '#74b84a', from: 270 },
];

export type Verdict = 'loves' | 'likes' | 'unsure' | 'new';

/** How many tries before this baby is happy with this food. One means love at first bite. */
const triesNeeded = (baby: Pick<Baby, 'id'>, food: string) => {
  const r = steady(`${baby.id}:${food}`);
  return r < 0.3 ? 1 : r < 0.62 ? 2 : 3 + Math.floor(r * 4);
};
export function verdict(baby: Pick<Baby, 'id' | 'life'>, food: string): Verdict {
  const tries = lifeOf(baby).foods[food] ?? 0, need = triesNeeded(baby, food);
  return tries === 0 ? 'new' : tries < need ? 'unsure' : need === 1 ? 'loves' : 'likes';
}

export function tasteFood(baby: Pick<Baby, 'id' | 'name' | 'life'>, foodId: string): { tries: number; text: string } {
  const food = FOODS.find(f => f.id === foodId) ?? FOODS[0], n = baby.name, name = food.label.toLowerCase();
  const tries = (lifeOf(baby).foods[food.id] ?? 0) + 1, need = triesNeeded(baby, food.id);
  if (need === 1) return { tries, text: tries === 1 ? `${food.label}. ${n} stopped, thought about it, and lunged for the spoon.` : `${food.label} again. Gone before you'd sat down.` };
  if (tries === need) return { tries, text: `${food.label}, try number ${tries}. And today, for no reason at all, ${n} ate it.` };
  if (tries > need) return { tries, text: `${n} ate the ${name} as if there had never been any trouble about it.` };
  const faces = [
    `${food.label}. A full-body shudder, then ${n} opened up to check it was really that bad.`,
    `${n} took the ${name}, held it a moment, and let it all slide back out.`,
    `The ${name} went on the bib, the floor and you. A little went in.`,
    `${n} turned away from the ${name}. No pressure. Another day.`,
  ];
  return { tries, text: faces[(tries - 1) % faces.length] };
}
