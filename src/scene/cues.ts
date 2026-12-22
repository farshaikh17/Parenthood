/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BabyState } from '../types';
import { isNightAt, sleepDrive, TIRED, TOO_HUNGRY } from '../simulation/sleep';

/** What a watching parent could notice. The picture and the caption both come from here, so they always agree. */
export interface Cues {
  rooting: boolean;
  lipSmacking: boolean;
  kneesUp: boolean;
  heavyNappy: boolean;
  rubbingEyes: boolean;
  snuffly: boolean;
}

export function readCues(s: BabyState, simTime: number): Cues {
  const awake = !s.isSleeping;
  return {
    rooting: awake && s.hunger > TOO_HUNGRY,
    lipSmacking: awake && s.hunger > 38 && s.hunger <= TOO_HUNGRY,
    kneesUp: awake && s.gasDiscomfort > 30,
    heavyNappy: s.diaperSoiled > 45,
    rubbingEyes: awake && sleepDrive(s, isNightAt(simTime)) >= TIRED,
    snuffly: s.healthState === 'sniffles' && (s.healthUntil || 0) > simTime,
  };
}

/** Observations, never answers: what you see, not what to do about it. Strongest signs first. */
export function cueSentences(c: Cues): string[] {
  const out: string[] = [];
  if (c.rooting) out.push('Turning towards your arm, mouth open.');
  if (c.kneesUp) out.push('Pulling both knees up, then going stiff.');
  if (c.heavyNappy) out.push('The nappy looks heavy.');
  if (c.rubbingEyes) out.push('Rubbing an eye and looking away.');
  if (c.lipSmacking) out.push('Smacking lips now and then.');
  if (c.snuffly) out.push('Breathing sounds blocked up.');
  return out;
}
