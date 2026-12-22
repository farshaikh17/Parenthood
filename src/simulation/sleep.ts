/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BabyMood, BabyState, DevelopmentalStage } from '../types';

/**
 * SLEEP, IN ONE PLACE
 * The engine, the words, the picture and the buttons all ask these questions here, so they
 * can't disagree. The signs a player can see use the same limits: a baby who is rubbing
 * their eyes is ready to sleep, and one who is rooting is too hungry to.
 */

/** Tired enough to fall asleep with help. Also when a baby starts rubbing their eyes. */
export const TIRED = 50;
/** Hungry enough to turn towards your arm, and too hungry to settle. */
export const TOO_HUNGRY = 55;
export const TOO_WINDY = 45;
/** Below this a baby is grizzling or crying, and needs holding before the cot will do. */
export const CALM = 65;
/** The dark does most of the work: a baby who wakes at night can be settled again however long they've slept. */
const NIGHT_PULL = 55;
/** Minutes asleep in your arms before a baby is heavy enough to move without much risk. */
export const HEAVY_AFTER_MINUTES = 1;

export const isNightAt = (simTime: number, startHour = 22, endHour = 7) => {
  const h = new Date(simTime).getHours();
  return startHour > endHour ? h >= startHour || h < endHour : h >= startHour && h < endHour;
};

/** How much the baby wants to sleep, 0 to 100. */
export const sleepDrive = (s: Pick<BabyState, 'sleepiness'>, night: boolean) => Math.min(100, s.sleepiness + (night ? NIGHT_PULL : 0));

/** A dirty nappy wakes a baby and keeps them awake. A wet one is only uncomfortable. */
export const nappyBothers = (s: Pick<BabyState, 'diaperType' | 'diaperSoiled'>) => s.diaperType === 'dirty' || s.diaperType === 'both' || s.diaperSoiled > 90;

export type KeptAwakeBy = 'hunger' | 'wind' | 'nappy' | 'upset' | 'awake';

/** What stops this baby falling asleep now, or null if nothing does. The first reason is the one to deal with first. */
export function keptAwakeBy(s: BabyState, night: boolean, where: 'cot' | 'arms', tired = TIRED): KeptAwakeBy | null {
  if (s.hunger > TOO_HUNGRY) return 'hunger';
  if (s.gasDiscomfort > TOO_WINDY) return 'wind';
  if (nappyBothers(s)) return 'nappy';
  if (sleepDrive(s, night) < tired) return 'awake';
  if (s.comfort < (where === 'cot' ? CALM : 45)) return 'upset';
  return null;
}

/** Roughly how long until a baby who isn't tired yet will be, in minutes. */
export const minutesUntilTired = (s: BabyState, wakeWindowMinutes: number) =>
  Math.max(5, Math.round(((TIRED - s.sleepiness) * wakeWindowMinutes * 1.6) / 100 / 5) * 5);

/** Mood follows from comfort and, when content, from tiredness and hunger. Never random. */
export function moodOf(s: BabyState, stage: DevelopmentalStage, night: boolean): BabyMood {
  if (s.isSleeping) return s.comfort > 60 ? 'sleeping_deep' : 'sleeping_light';
  if (s.comfort > 70) {
    const drive = sleepDrive(s, night);
    if (drive > 65) return 'drowsy';
    if (s.comfort > (stage === 'newborn' ? 75 : 65) && s.hunger < 50 && drive < TIRED && (s.awakeMinutesElapsed > 10 || stage !== 'newborn')) return 'playful';
    return 'quiet_alert';
  }
  return s.comfort > 45 ? 'fussy' : s.comfort > 20 ? 'active_crying' : 'inconsolable';
}

export const isCrying = (m: BabyMood) => m === 'active_crying' || m === 'inconsolable';

/** What you'd notice about a baby who has just woken. Used in the timeline. */
export const wokeBecause = (s: BabyState) =>
  s.hunger > TOO_HUNGRY ? 'Hungry, by the look of it.' : nappyBothers(s) ? 'The nappy had a lot to do with it.' : s.gasDiscomfort > TOO_WINDY ? 'Knees up, and a tight tummy.' : 'No reason you could find. They do that between sleeps.';
