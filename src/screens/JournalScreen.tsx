/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState } from 'react';
import { Play } from 'lucide-react';
import { Baby, DayLog, JournalEntry, Milestone, SimulationEvent } from '../types';
import { getDayLog, summarizeDay } from '../simulation/dayLog';
import { formatDevelopmentalAge, getDevelopmentalAgeDays } from '../simulation/clock';
import { buildWeekSummaries } from '../simulation/report';
import { field, page, quietButton } from '../components/ui';
import { KeepsakeDialog } from '../components/KeepsakeDialog';
import { KeepsakeArt } from '../scene/KeepsakeArt';
import { appearanceOf } from '../scene/appearance';
import { collected, keepsakes, type Keepsake } from '../scene/keepsakes';
import { MemoryFilm } from '../components/MemoryFilm';
import { saveImage, wallImage } from '../utils/pictureImage';
import { CHAPTERS, chapterIndex, chapterNumber } from '../simulation/chapters';
import { ALL_SIGHTS } from '../content/outings';
import { SightArt } from '../scene/SightArt';
import { lifeOf } from '../simulation/life';
import { isLifeNote, isPictureNote, pictureNote } from '../simulation/notes';

export type BookTab = 'pictures' | 'journal' | 'weeks';
interface JournalScreenProps {
  openAt?: BookTab;
  /** Sharing with a second phone, so notes are seen there too. */
  shared?: boolean;
  baby: Baby;
  milestones: Milestone[];
  journalEntries: JournalEntry[];
  recentEvents: SimulationEvent[];
  dayLogs: DayLog[];
  simulatedTimeMs: number;
  onAddJournalEntry: (entry: JournalEntry) => void;
  onPictureNote: (k: Keepsake & { day: number }, text: string) => void;
}

export const JournalScreen: React.FC<JournalScreenProps> = ({
  openAt = 'pictures',
  shared = false,
  baby,
  milestones,
  journalEntries,
  recentEvents,
  dayLogs,
  simulatedTimeMs,
  onAddJournalEntry,
  onPictureNote,
}) => {
  const [activeTab, setActiveTab] = useState<BookTab>(openAt);
  const weeks = buildWeekSummaries(dayLogs, recentEvents, milestones, baby);
  const [parentNote, setParentNote] = useState<string>('');

  // "Day N" = real days of caring; developmental age is shown separately
  const ageDays = Math.max(0, Math.floor((simulatedTimeMs - baby.birthTimestamp) / (24 * 60 * 60 * 1000)));
  const devAgeDays = getDevelopmentalAgeDays(baby);

  const handleGenerateReflection = () => {
    const todayLog = getDayLog(dayLogs, ageDays);
    const stats = summarizeDay(todayLog);
    const dayStart = baby.birthTimestamp + ageDays * 86400000;
    const dayEnd = dayStart + 86400000;
    const milestonesToday = milestones.filter(m => m.unlocked && m.unlockedAtTimestamp && m.unlockedAtTimestamp >= dayStart && m.unlockedAtTimestamp < dayEnd).map(m => m.title);

    const reflection = `Day ${ageDays + 1}: ${stats.feedsCount} feed${stats.feedsCount === 1 ? '' : 's'}, ${stats.diapersCount} nappy change${stats.diapersCount === 1 ? '' : 's'}, about ${stats.sleepHoursTotal} hours of sleep and ${stats.cryingMinutesTotal} minutes of crying so far.` +
        (todayLog.nightWakings > 0 ? ` ${todayLog.nightWakings} night waking${todayLog.nightWakings === 1 ? '' : 's'}.` : '') +
        (todayLog.autopilotActions > 0 ? ` ${todayLog.autopilotActions} of the care actions happened while you were away.` : '');

    const newEntry: JournalEntry = {
      id: `journal_${Date.now()}`,
      dayNumber: ageDays,
      simDateString: new Date(simulatedTimeMs).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }),
      title: `Day ${ageDays + 1}, ${formatDevelopmentalAge(devAgeDays)}`,
      summary: `${stats.feedsCount} feeds, ${stats.diapersCount} changes, ${stats.sleepHoursTotal}h sleep, ${stats.cryingMinutesTotal} min crying`,
      reflection,
      educationalInsight: '',
      parentNotes: parentNote.trim() || undefined,
      stats,
      milestonesEarned: milestonesToday
    };

    onAddJournalEntry(newEntry);
    setParentNote('');
  };

  const pictures = keepsakes(baby, dayLogs, milestones);
  const have = collected(pictures);
  const seen = lifeOf(baby).seen;
  const [openId, setOpenId] = useState<string | null>(null);
  const opened = have.find(k => k.id === openId);
  const [film, setFilm] = useState(false);
  const [wallStatus, setWallStatus] = useState('');
  const grid = useRef<HTMLUListElement>(null);
  const saveWall = async () => {
    const art = Array.from(grid.current?.querySelectorAll<SVGSVGElement>('button svg') ?? []);
    setWallStatus(await saveImage(() => wallImage(have.map((k, i) => ({ svg: art[i], title: k.title })), baby.name, `${have.length} ${have.length === 1 ? 'first' : 'firsts'}, day ${ageDays + 1}`), 'parenthood-wall.png'));
  };
  const chapter = chapterIndex(devAgeDays);

  return (
    <div className={`${page} space-y-5`}>
      
      <h2 className="sr-only">{baby.name}'s book</h2>

      <div className="grid grid-cols-3 gap-1 p-1 rounded-full bg-stone-950 text-base font-semibold" role="group" aria-label="Pages">
        {([['pictures', 'Pictures'], ['journal', 'Diary'], ['weeks', 'Story']] as const).map(([tab, label]) => (
          <button key={tab} type="button" aria-pressed={activeTab === tab} onClick={() => setActiveTab(tab)} className={`min-h-11 rounded-full ${activeTab === tab ? 'bg-lamp text-ink' : 'text-stone-300 hover:text-stone-50'}`}>{label}</button>
        ))}
      </div>

      {activeTab === 'pictures' && (
        <div className="space-y-4">
          <p className="text-base text-stone-300">
            {have.length === 0 ? `The first time anything happens, a picture goes up on ${baby.name}'s wall and into this book.` : `${have.length} of ${pictures.length} firsts so far.`}
          </p>
          {have.length >= 3 && (
            <div className="flex flex-wrap gap-2.5">
              <button type="button" onClick={() => setFilm(true)} className="min-h-12 px-5 rounded-full bg-lamp hover:bg-lamp-deep text-ink text-base font-bold flex items-center gap-2"><Play className="w-5 h-5" />Play the film</button>
              <button type="button" onClick={saveWall} className="min-h-12 px-5 rounded-full bg-stone-700 hover:bg-stone-600 text-base font-semibold">Save the whole wall</button>
            </div>
          )}
          <p role="status" className="text-base text-stone-300 empty:hidden">{wallStatus}</p>
          <ul ref={grid} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {[...have, ...pictures.filter(k => k.day === null)].map((k, i) => (
              <li key={k.id}>
                {k.day !== null ? (
                  <button type="button" onClick={() => setOpenId(k.id)} className={`w-full h-full text-left bg-[#fffdf6] text-ink p-2.5 pb-3 rounded-sm transition-transform hover:rotate-0 ${i % 2 ? 'rotate-[1.2deg]' : 'rotate-[-1.4deg]'}`}>
                    <KeepsakeArt id={k.id} look={appearanceOf(baby)} className="w-full h-auto block" />
                    <span className="block mt-2 font-story text-base font-bold leading-tight">{k.title}</span>
                    <span className="block text-sm">Day {k.day + 1}</span>
                  </button>
                ) : (
                  <div className="h-full p-2.5 pb-3 rounded-sm border-2 border-dashed border-stone-700 text-stone-300">
                    <div className="aspect-square bg-stone-800/50" />
                    <span className="block mt-2 font-story text-base leading-tight">{k.title}</span>
                    <span className="block text-sm">Not yet</span>
                  </div>
                )}
              </li>
            ))}
          </ul>
          {seen.length > 0 && (
            <section className="pt-4">
              <h3 className="text-lg font-bold">Seen on the way</h3>
              <p className="text-base text-stone-300">{seen.length} of {ALL_SIGHTS.length}. {seen.length === ALL_SIGHTS.length ? "That's the whole world, more or less." : 'You find the rest by going out.'}</p>
              <ul className="mt-3 grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-8 gap-2.5">
                {ALL_SIGHTS.filter(s => seen.includes(s.id)).map(s => (
                  <li key={s.id} className="rounded-full aspect-square bg-[#a9d4ef] overflow-hidden"><svg viewBox="-75 -140 150 150" className="block w-full h-full p-[14%] overflow-visible" role="img" aria-label={s.label}><SightArt id={s.id} /></svg></li>
                ))}
              </ul>
            </section>
          )}
          {opened && <KeepsakeDialog baby={baby} keepsake={opened} note={pictureNote(journalEntries, opened.id)} onNote={text => onPictureNote(opened, text)} onClose={() => setOpenId(null)} />}
          {film && <MemoryFilm baby={baby} dayLogs={dayLogs} milestones={milestones} journalEntries={journalEntries} onClose={() => setFilm(false)} />}
        </div>
      )}

      {activeTab === 'journal' && (
        <div className="space-y-7">
          <div className="space-y-3">
            <label htmlFor="diary-note" className="block font-story text-lg font-bold">How was day {ageDays + 1} with {baby.name}?</label>
            <textarea id="diary-note" rows={3} value={parentNote} onChange={(e) => setParentNote(e.target.value)} maxLength={4000} aria-describedby="diary-help" className={`${field} py-3`} />
            <p id="diary-help" className="text-base text-stone-300">Today's feeds, sleep and crying are added for you. A note is optional, and {shared ? 'you can both read it' : 'stays on this device'}.</p>
            <button type="button" onClick={handleGenerateReflection} className={quietButton}>Write today's entry</button>
          </div>

          {journalEntries.map(entry => (
            <article key={entry.id} className="space-y-1.5 text-base leading-relaxed">
              <h3 className="text-lg font-bold">{entry.title.replace(' • ', ', ')}</h3>
              <p className="text-stone-300">{isPictureNote(entry) ? `On the back of the picture, day ${entry.dayNumber + 1}` : entry.simDateString}</p>
              {isLifeNote(entry) && <p className="text-stone-200">{entry.summary}.</p>}
              {entry.parentNotes && <p className="whitespace-pre-wrap [overflow-wrap:anywhere] font-story text-lg">{entry.parentNotes}</p>}
              {entry.reflection && <p className="text-stone-200">{entry.reflection}</p>}
              {entry.educationalInsight && <p className="text-stone-300">{entry.educationalInsight}</p>}
            </article>
          ))}
        </div>
      )}

      {/* Week summaries, computed from the day log only */}
      {activeTab === 'weeks' && (
        <div className="space-y-7">
          <ol className="space-y-1" aria-label="Chapters">
            {CHAPTERS.map((c, i) => (
              <li key={c.title} aria-current={i === chapter ? 'step' : undefined} className={`rounded-lg px-4 ${i === chapter ? 'bg-stone-800 py-4' : 'py-2'}`}>
                <h3 className={`font-bold leading-tight ${i === chapter ? 'text-2xl' : 'text-lg'} ${i > chapter ? 'text-stone-400' : ''}`}><span className="sr-only">{chapterNumber(i)}: </span>{c.title}</h3>
                <p className={i > chapter ? 'text-stone-400' : 'text-stone-300'}>{c.age}{i < chapter ? ', behind you' : ''}</p>
                {i === chapter && <>
                  <p className="mt-2 text-base leading-relaxed">{c.text}</p>
                  <div className="mt-3 h-2 rounded-full bg-stone-950 overflow-hidden" aria-hidden="true"><div className="h-full bg-lamp" style={{ width: `${Math.max(3, Math.min(100, ((devAgeDays - c.from) / (c.until - c.from)) * 100))}%` }} /></div>
                </>}
              </li>
            ))}
          </ol>
          {weeks.length === 0 && <p className="text-base text-stone-300">The first week's summary appears after the first day.</p>}
          {weeks.slice().reverse().map(w => (
            <section key={w.weekIndex} className="space-y-2">
              <h3 className="text-lg font-bold">Week {w.weekIndex + 1}{w.days < 7 ? `, ${w.days} day${w.days === 1 ? '' : 's'} so far` : ''}</h3>
              <dl className="grid grid-cols-3 sm:grid-cols-5 gap-x-4 gap-y-3">
                {([['Feeds', w.feeds], ['Nappies', w.diaperChanges], ['Sleep per day', `${w.sleepHoursPerDay} h`], ['Crying per day', `${w.cryingMinutesPerDay} min`], ['Night wakings', w.nightWakings]] as const).map(([label, value]) => (
                  <div key={label} className="flex flex-col-reverse justify-end">
                    <dt className="text-sm text-stone-300">{label}</dt>
                    <dd className="font-story text-2xl font-bold">{value}</dd>
                  </div>
                ))}
              </dl>
              <p className="text-base text-stone-300">You looked after {baby.name} {w.userActions} time{w.userActions === 1 ? '' : 's'}{w.autopilotActions > 0 ? `, and ${w.autopilotActions} more happened while you were away` : ''}.</p>
              {w.milestones.length > 0 && <p className="text-base">New this week: {w.milestones.join(', ')}.</p>}
              {w.notableEvents.length > 0 && <p className="text-base text-stone-300">{w.notableEvents.join('. ')}.</p>}
            </section>
          ))}
        </div>
      )}
    </div>
  );
};
