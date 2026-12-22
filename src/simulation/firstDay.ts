/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Baby, BabyState, CareActionRecord } from '../types';
import { lifeOf } from './life';
import { sleepDrive, TIRED } from './sleep';

/**
 * THE FIRST DAY
 * A new parent gets shown round, one small thing at a time. Each only comes up when it
 * makes sense for the baby right now, and nothing has to be done.
 */
export type FirstKind = 'hello' | 'feed' | 'burp' | 'change_diaper' | 'play' | 'cuddle' | 'page' | 'room';
export interface First { kind: FirstKind; text: string; label: string }

/** The ones that aren't care are remembered here, under a name no life moment uses. */
export const firstKey = (kind: FirstKind) => `first_${kind}`;
export const FIRST_DAY_MS = 24 * 3_600_000;

export function firstDay(baby: Baby, s: BabyState, records: CareActionRecord[], now: number, night: boolean): { done: number; total: number; next: First | null } | null {
  if (now - baby.birthTimestamp > FIRST_DAY_MS) return null;
  const n = baby.name, kept = lifeOf(baby).moments;
  const cared = (type: string) => records.some(r => r.source !== 'autopilot' && r.actionType === type && r.effectiveness !== 'ineffective');
  const calm = !s.isSleeping && s.comfort > 70, tired = sleepDrive(s, night) >= TIRED;
  const all: (First & { done: boolean; when: boolean })[] = [
    { kind: 'hello', label: 'Offer a finger', text: `Say hello. ${n}'s hand is about the size of your thumb.`, done: Boolean(kept[firstKey('hello')]), when: !s.isSleeping },
    { kind: 'feed', label: 'Try some milk', text: `That mouth keeps turning towards you. It's looking for something.`, done: cared('feed'), when: !s.isSleeping && s.hunger > 38 },
    { kind: 'burp', label: 'Pat their back', text: `Milk goes down with air. A pat on the back brings some of it up again.`, done: cared('burp'), when: !s.isSleeping && s.gasDiscomfort >= 10 },
    { kind: 'change_diaper', label: 'Change the nappy', text: 'Your first nappy. Everyone puts the first one on backwards.', done: cared('change_diaper'), when: !s.isSleeping && s.diaperSoiled >= 20 },
    { kind: 'play', label: 'Pull a face', text: `${n} is looking straight at you. Pull a face, and see what comes back.`, done: cared('play'), when: calm && !tired },
    { kind: 'cuddle', label: `Hold ${n}`, text: tired ? `Rubbing an eye. That's what tired looks like. Pick ${n} up and rock, slowly.` : `Hold ${n} for a while. There's nowhere else to be.`, done: records.some(r => r.source !== 'autopilot' && r.actionType === 'cuddle' && r.effectiveness === 'excellent'), when: !s.isSleeping && tired },
    { kind: 'page', label: 'Open the book', text: `${n} is asleep. Write down one thing about today, before it goes.`, done: Boolean(kept[firstKey('page')]), when: s.isSleeping },
    { kind: 'room', label: 'Do up the room', text: 'You never did finish this room. Walls, a rug, something to hang up.', done: Boolean(kept[firstKey('room')]), when: s.isSleeping },
  ];
  const next = all.find(f => !f.done && f.when);
  return { done: all.filter(f => f.done).length, total: all.length, next: next ? { kind: next.kind, text: next.text, label: next.label } : null };
}
