/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, X } from 'lucide-react';
import { Baby, DayLog, JournalEntry, Milestone } from '../types';
import { getDevelopmentalAgeDays, formatDevelopmentalAge } from '../simulation/clock';
import { pictureNote } from '../simulation/notes';
import { appearanceOf } from '../scene/appearance';
import { collected, keepsakes } from '../scene/keepsakes';
import { KeepsakeArt } from '../scene/KeepsakeArt';
import { soundFx } from '../utils/audio';
import { FullScene } from './FullScene';

const SLIDE_MS = 5200;
const round = 'grid place-items-center w-12 h-12 rounded-full bg-stone-800 hover:bg-stone-700 disabled:opacity-40';

/** Your pictures, in order, with a music box. Made from what actually happened. */
export const MemoryFilm: React.FC<{ baby: Baby; dayLogs: DayLog[]; milestones: Milestone[]; journalEntries: JournalEntry[]; onClose: () => void }> = ({ baby, dayLogs, milestones, journalEntries, onClose }) => {
  // Fixed when the film starts, so a new first can't shuffle the slides
  const [pictures] = useState(() => collected(keepsakes(baby, dayLogs, milestones)));
  const [totals] = useState(() => dayLogs.reduce((t, d) => ({ feeds: t.feeds + d.feeds, changes: t.changes + d.diaperChanges, nights: t.nights + d.nightWakings }), { feeds: 0, changes: 0, nights: 0 }));
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches);
  const last = pictures.length + 1;

  useEffect(() => { soundFx.startLullaby(); return () => soundFx.stopLullaby(); }, []);
  useEffect(() => {
    if (!playing || at === last) return;
    const t = window.setTimeout(() => setAt(at + 1), at === 0 ? 3200 : SLIDE_MS);
    return () => window.clearTimeout(t);
  }, [playing, at, last]);

  const picture = pictures[at - 1];
  const words = picture && pictureNote(journalEntries, picture.id);
  const count = (n: number, one: string, many: string) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

  return (
    <FullScene label={`${baby.name}'s film`} onEscape={onClose}>
      <div className="h-full flex flex-col px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center gap-4">
          <div className="flex-1 flex gap-1" aria-hidden="true">{Array.from({ length: last + 1 }, (_, i) => <span key={i} className={`h-1 flex-1 rounded-full ${i <= at ? 'bg-lamp' : 'bg-stone-700'}`} />)}</div>
          <button type="button" onClick={onClose} aria-label="Close the film" className={round}><X className="w-6 h-6" /></button>
        </div>
        <div className="flex-1 min-h-0 grid place-items-center py-4" role="group" aria-live="polite" aria-atomic="true">
          {picture ? (
            <figure key={picture.id} className="film-picture bg-[#fffdf6] text-ink p-3.5 pb-5 rounded-sm w-[min(24rem,86vw,52dvh)]" style={{ rotate: `${[-1.5, 1.2, -0.6, 1.8][at % 4]}deg` }}>
              <KeepsakeArt id={picture.id} look={appearanceOf(baby)} className="w-full h-auto block" />
              <figcaption>
                <span className="block mt-3 font-story text-2xl font-bold leading-tight">{picture.title}</span>
                <span className="block font-story text-base">Day {picture.day + 1}</span>
                <span className="block mt-1.5 text-base leading-snug max-h-[7rem] overflow-y-auto [overflow-wrap:anywhere]">{words || picture.caption}</span>
              </figcaption>
            </figure>
          ) : at === 0 ? (
            <div key="start" className="story-in text-center max-w-md">
              <p className="font-story text-5xl font-bold leading-tight [overflow-wrap:anywhere]">{baby.name}</p>
              <p className="mt-3 text-xl text-stone-200">So far.</p>
            </div>
          ) : (
            <div key="end" className="story-in text-center max-w-md space-y-4">
              <p className="font-story text-2xl leading-snug">{[[totals.feeds, 'feed', 'feeds'], [totals.changes, 'nappy', 'nappies'], [totals.nights, 'night waking', 'night wakings'], [pictures.length, 'first', 'firsts']].filter(([n]) => Number(n) > 0).map(([n, one, many]) => `${count(Number(n), String(one), String(many))}.`).join(' ')}</p>
              <p className="text-xl leading-snug text-stone-200 [overflow-wrap:anywhere]">{baby.name} {getDevelopmentalAgeDays(baby) < 1 ? 'was' : 'is'} {formatDevelopmentalAge(getDevelopmentalAgeDays(baby))}. {baby.name} won't remember any of it. You will.</p>
            </div>
          )}
        </div>
        <div className="flex items-center justify-center gap-4">
          <button type="button" onClick={() => setAt(Math.max(0, at - 1))} disabled={at === 0} aria-label="Previous" className={round}><ChevronLeft className="w-6 h-6" /></button>
          {at === last
            ? <button type="button" data-autofocus onClick={() => { setAt(0); setPlaying(true); }} className="min-h-12 px-7 rounded-full bg-lamp text-ink font-bold">Watch again</button>
            : <button type="button" data-autofocus onClick={() => setPlaying(v => !v)} aria-label={playing ? 'Pause' : 'Play'} className="grid place-items-center w-14 h-14 rounded-full bg-lamp text-ink">{playing ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6" />}</button>}
          <button type="button" onClick={() => setAt(Math.min(last, at + 1))} disabled={at === last} aria-label="Next" className={round}><ChevronRight className="w-6 h-6" /></button>
        </div>
      </div>
    </FullScene>
  );
};
