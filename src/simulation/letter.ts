/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ALL_SIGHTS } from '../content/outings';
import { FOODS, verdict } from '../content/foods';
import { TOYS } from '../content/moments';
import { Baby, DayLog, JournalEntry, Milestone, Parent } from '../types';
import { lifeOf } from './life';
import { isPictureNote } from './notes';

/** A letter to the baby, made only from things that happened and choices the player made. */
export function buildLetter(baby: Baby, parents: Parent[], logs: DayLog[], milestones: Milestone[], entries: JournalEntry[]): string[] {
  const life = lifeOf(baby), chose = life.moments, p: string[] = [];
  const sum = (f: (d: DayLog) => number) => logs.reduce((t, d) => t + f(d), 0);
  const nights = sum(d => d.nightWakings), feeds = sum(d => d.feeds), changes = sum(d => d.diaperChanges);
  const n = (v: number, one: string, many: string) => `${v.toLocaleString()} ${v === 1 ? one : many}`;
  const list = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
  const year = baby.developmentalAgeDays >= 365;

  p.push(year ? "You're one today. You won't remember any of this, so I'm writing it down." : "You won't remember any of this, so I'm writing it down.");
  p.push(({
    me: 'When you arrived, everyone asked who you looked like. I said me. I was showing off.',
    family: 'When you arrived, everyone asked who you looked like. Somebody found an old photograph with your exact frown in it.',
    nobody: 'When you arrived, everyone asked who you looked like. I said nobody. You looked like you.',
  } as Record<string, string>)[chose.looks] ?? 'When you arrived I had no idea what I was doing. I hope it showed less than it felt.');
  const sib = baby.sibling?.name;
  if (sib) p.push(`You were never the only one. ${({
    home: `${sib} asked when you were going home. I said you were home, and they went and found you a cup.`,
    hold: `The first day, I held you and ${sib} in the same lap, and it was only just big enough, and it still is.`,
    was: `${sib} never believed they were once as small as you. I have it in writing.`,
  } as Record<string, string>)[chose.sib_meet] ?? `${sib} got here first, and has a lot to tell you.`}${chose.sib_rules === 'listen' ? ` One night I heard ${sib} tell you that if you were ever scared, you could say so. I'd like you both to remember that.` : ''}`);
  if (feeds || changes) p.push(`Since then there have been ${list([feeds ? n(feeds, 'feed', 'feeds') : '', changes ? n(changes, 'nappy', 'nappies') : '', nights ? n(nights, 'broken night', 'broken nights') : ''].filter(Boolean))}. I'm not complaining. I'm only saying I counted.`);
  const song = ({ lullaby: 'I sang you the first verse of a lullaby, because it was the only verse I knew.', chorus: 'I sang you the chorus of a loud song, very quietly.', advert: 'I sang you a sofa advert. I am sorry about that.' } as Record<string, string>)[chose.song];
  if (song) p.push(`At four in the morning ${song}${chose.hum ? ' Months later you hummed it back to me.' : ''}`);
  if (chose.toy) p.push(`Somebody sent you ${{ rabbit: 'a rabbit', whale: 'a whale', oddity: 'a toy that nobody could identify' }[chose.toy]}. ${chose.lost ? `We once left ${TOYS[chose.toy]} on the number 12, and I found out what I would do for you, which was ${{ run: 'run after a bus', depot: 'describe a soft toy to a stranger, in detail', poster: 'draw a poster' }[chose.lost] ?? 'anything'}.` : 'You ignored it for weeks and then you loved it.'}`);
  const small = [
    chose.paint && `your walls were ${{ mint: 'green', sun: 'yellow', rose: 'pink', sky: 'blue' }[chose.paint]}`,
    chose.washing === 'odd' && 'you never once wore two socks that matched',
    chose.wet === 'tent' && 'we lived for a whole day in a tent made of a sheet',
    chose.keys && 'your favourite toy was a wooden spoon',
    chose.leaf === 'name' && 'there was a plant called Kevin',
  ].filter((x): x is string => Boolean(x));
  if (small.length) p.push(`Things nobody else will think to tell you: ${list(small.slice(0, 4))}.`);
  const loved = FOODS.filter(f => verdict(baby, f.id) === 'loves').map(f => f.label.toLowerCase()), unsure = FOODS.filter(f => verdict(baby, f.id) === 'unsure').map(f => f.label.toLowerCase());
  if (loved.length) p.push(`You loved ${list(loved.slice(0, 3))} from the very first spoon.${unsure.length ? ` We are still discussing the ${unsure[0]}.` : ''}`);
  const seen = life.seen.map(id => ALL_SIGHTS.find(s => s.id === id)?.label).filter((s): s is string => Boolean(s)).map(s => s[0].toLowerCase() + s.slice(1));
  if (seen.length) p.push(`I showed you ${list(seen.slice(0, 4))}. Mostly you looked at me.`);
  const other = parents.length > 1;
  if (other && chose.score) p.push(({ go: 'Some nights I got up so somebody else could sleep.', nudge: "Some nights I pretended to be asleep. I'm telling you so that you know we were people.", laugh: 'One night we laughed so much, trying not to wake you, that we woke you.' } as Record<string, string>)[chose.score]);
  if (!other && chose.alone) p.push('A lot of nights it was only you and me. I used to think that was the hard part. It was also the best part.');
  if (milestones.find(m => m.id === 'first_social_smile')?.unlocked) p.push('Then one day you smiled, and it was at me, and I have not been the same since.');
  if (chose.sunrise === 'look') p.push('There was a sunrise, early on, that only you and I got up for. I would not have chosen to be awake. I have thought about it most days since.');
  const words = entries.filter(isPictureNote).map(e => e.parentNotes).filter(Boolean);
  if (words.length) p.push(`On the back of a picture I once wrote: "${words[0]}" I still think so.`);
  p.push(year && !milestones.find(m => m.id === 'first_steps')?.unlocked ? "You're not walking yet. Take your time. I am in no hurry at all." : 'You keep getting bigger. Take your time.');
  return p;
}

export const signature = (parents: Parent[]) => parents.map(p => p.name).join(' and ');
