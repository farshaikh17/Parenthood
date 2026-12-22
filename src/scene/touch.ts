/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BabyMood, BabyState, DevelopmentalStage } from '../types';
import { TIRED } from '../simulation/sleep';
import { Cues } from './cues';

/**
 * TOUCHING THE BABY
 * Touch never changes anything: it is another way of asking the question. Each part of
 * the baby answers for one need, so a careful parent can rule things in and out.
 */
export type TouchZone = 'cheek' | 'tummy' | 'nappy' | 'hand' | 'foot';
export type TouchSound = 'coo' | 'giggle' | 'sigh' | 'grizzle' | 'none';
export interface TouchAnswer { text: string; sound: TouchSound; reaction: 'turn' | 'tense' | 'grip' | 'kick' | 'soft' }
export interface Touch { zone: TouchZone; reaction: TouchAnswer['reaction']; key: number }

export const TOUCH_LABELS: Record<TouchZone, (name: string) => string> = {
  cheek: n => `Stroke ${n}'s cheek`, tummy: n => `Rest a hand on ${n}'s tummy`, nappy: n => `Feel ${n}'s nappy`,
  hand: n => `Offer ${n} a finger`, foot: n => `Tickle ${n}'s foot`,
};

export function answerTouch(zone: TouchZone, name: string, s: BabyState, stage: DevelopmentalStage): TouchAnswer {
  const upset = ['fussy', 'active_crying', 'inconsolable'].includes(s.mood);
  const crying = upset && s.mood !== 'fussy';
  const a = (text: string, reaction: TouchAnswer['reaction'], sound: TouchSound = 'none'): TouchAnswer => ({ text, reaction, sound });

  switch (zone) {
    case 'cheek':
      if (s.isSleeping) return a(`${name} sighs and sleeps on.`, 'soft', 'sigh');
      if (s.hunger > 55) return a(`${name} turns hard towards your finger, mouth wide open.`, 'turn', 'grizzle');
      if (s.hunger > 38) return a(`${name} turns a little towards your finger, then gives up.`, 'turn');
      return upset ? a(`${name} doesn't turn to your finger. It's something else.`, 'soft', 'grizzle') : a(`Warm and very soft. ${name} looks straight at you.`, 'soft', 'coo');
    case 'tummy':
      if (s.gasDiscomfort > 55) return a(`Tight as a drum. ${name} pulls both knees up.`, 'tense', 'grizzle');
      if (s.gasDiscomfort > 30) return a('A bit firm, and something is gurgling.', 'tense');
      return a(upset ? 'Soft. The trouble is somewhere else.' : 'Soft. It rises and falls under your hand.', 'soft');
    case 'nappy':
      if (s.diaperSoiled > 70) return a('Heavy, and warm. No doubt about it.', 'soft', upset ? 'grizzle' : 'none');
      if (s.diaperSoiled > 45) return a('Squashy. It has seen better days.', 'soft');
      if (s.diaperSoiled >= 20) return a('A little damp, if you had to say.', 'soft');
      return a('Light and dry.', 'soft');
    case 'hand':
      if (s.isSleeping) return a('Fast asleep, and the fingers still close round yours.', 'grip');
      if (s.sleepiness >= TIRED || s.mood === 'drowsy') return a(`${name} takes your finger, then loses hold of it. Heavy hands.`, 'grip');
      if (crying) return a(`${name} grips your finger hard and doesn't let go.`, 'grip');
      if (stage === 'mover') return a(`${name} takes your finger and pulls. Up. Now.`, 'grip', 'coo');
      return stage === 'infant_4_6mo' || stage === 'sitter' ? a(`${name} takes your finger and pulls it in for a taste.`, 'grip', 'coo') : a(`A whole hand closes round one finger, and holds on.`, 'grip', 'coo');
    case 'foot':
      if (s.isSleeping) return a('The toes curl, then uncurl.', 'soft');
      if (upset) return a(`${name} kicks your hand away. Not now.`, 'kick', 'grizzle');
      if (stage !== 'newborn' && stage !== 'social_infant') return a(`${name} laughs out loud. Do it again.`, 'kick', 'giggle');
      if (stage === 'social_infant') return a(`${name} kicks and beams at you.`, 'kick', 'coo');
      return a('The toes fan right out, then curl in.', 'kick');
  }
}

/** Where a free hand is, in the baby's own drawing units, so the touch target and the drawn hand agree. */
export function handPosition(mood: BabyMood, cues: Cues): [number, number] {
  if (mood === 'sleeping_deep' || mood === 'sleeping_light') return [58, -29];
  const side = mood === 'drowsy' || cues.rubbingEyes ? -1 : 1;
  const [x, y] = mood === 'active_crying' || mood === 'inconsolable' ? [69, -8] : mood === 'playful' ? [58, -29] : [57, 43];
  return [x * side, y];
}
