/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import { Baby, BabyState, CareActionRecord, DayLog, JournalEntry, Milestone, Parent, SimulationEvent, UserProfile } from '../types';
import { buildJourneyReport } from '../simulation/report';
import { buildFactualStory } from '../simulation/story';
import { ArrowLeft, Play } from 'lucide-react';
import { Letter } from '../components/Letter';
import { buildLetter, signature } from '../simulation/letter';
import { MemoryFilm } from '../components/MemoryFilm';
import { Section, page, primaryButton } from '../components/ui';
import { KeepsakeArt } from '../scene/KeepsakeArt';
import { appearanceOf } from '../scene/appearance';
import { collected, keepsakes } from '../scene/keepsakes';

interface Props {
  baby: Baby;
  babyState: BabyState;
  parents: Parent[];
  userProfile: UserProfile | null;
  actionRecords: CareActionRecord[];
  events: SimulationEvent[];
  dayLogs: DayLog[];
  milestones: Milestone[];
  journalEntries: JournalEntry[];
  onKeepGoing: () => void;
  onStartAgain: () => void;
}

/**
 * M10 — "Your first year". Everything on this screen comes from the journey report,
 * which is computed only from local records. No grades, no verdicts.
 */
export const JourneyReportScreen: React.FC<Props> = ({ baby, babyState, parents, userProfile, actionRecords, events, dayLogs, milestones, journalEntries, onKeepGoing, onStartAgain }) => {
  const report = useMemo(
    () => buildJourneyReport(baby, babyState, parents, userProfile, actionRecords, events, dayLogs, milestones),
    [baby, babyState, parents, userProfile, actionRecords, events, dayLogs, milestones]
  );
  const factualStory = useMemo(() => buildFactualStory(report), [report]);
  const [letter, setLetter] = useState<string[] | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [film, setFilm] = useState(false);

  const pictures = collected(keepsakes(baby, dayLogs, milestones));

  return (
    <div className={page}>
      <button type="button" onClick={onKeepGoing} className="min-h-11 flex items-center gap-2 text-base text-stone-300 hover:text-stone-50"><ArrowLeft className="w-5 h-5" />Back to {baby.name}</button>
      <h1 className="mt-3 text-4xl font-bold leading-tight">Your first year</h1>
      <p className="mt-1 text-lg text-stone-300">You and {baby.name}, over {report.careDays} {report.careDays === 1 ? 'day' : 'days'} of care.</p>
      <button type="button" onClick={() => setFilm(true)} className={`${primaryButton} mt-5 flex items-center justify-center gap-2.5`}><Play className="w-6 h-6 shrink-0" />Watch {baby.name}'s film</button>
      <button type="button" onClick={() => setLetter(buildLetter(baby, parents, dayLogs, milestones, journalEntries))} className="mt-3 w-full min-h-13 px-6 rounded-full bg-stone-800 hover:bg-stone-700 font-story text-lg font-bold">Read the letter</button>
      {letter && <Letter to={baby.name} lines={letter} from={signature(parents)} action="Close the letter" onClose={() => setLetter(null)} />}
      {film && <MemoryFilm baby={baby} dayLogs={dayLogs} milestones={milestones} journalEntries={journalEntries} onClose={() => setFilm(false)} />}
      <h2 className="sr-only">Your journey</h2>

      {pictures.length > 0 && (
        <ul className="mt-6 grid grid-cols-4 sm:grid-cols-6 gap-2.5" aria-label="Pictures from the book">
          {pictures.map((k, i) => <li key={k.id} className={`bg-[#fffdf6] p-1.5 pb-4 ${i % 2 ? 'rotate-2' : '-rotate-2'}`}><KeepsakeArt id={k.id} look={appearanceOf(baby)} className="block w-full h-auto" /><span className="sr-only">{k.title}</span></li>)}
        </ul>
      )}

      <dl className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-5">
        {([['Feeds', report.totals.feeds], ['Nappy changes', report.totals.diaperChanges], ['Night wakings', report.totals.nightWakings], ['Milestones', report.milestonesReached.length]] as const).map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse justify-end"><dt className="text-base text-stone-300">{label}</dt><dd className="font-story text-4xl font-bold text-lamp">{value}</dd></div>
        ))}
      </dl>

      <Section title={`${baby.name}'s story so far`}>{factualStory.map((para, i) => <p key={i} className="text-lg leading-relaxed">{para}</p>)}</Section>
      {[{ title: 'What went well', items: report.strengths }, { title: 'What was hard', items: report.challenges }, { title: 'Patterns', items: report.patterns }].filter(s => s.items.length > 0).map(s => (
        <Section key={s.title} title={s.title}><ul className="space-y-2 text-base leading-relaxed">{s.items.map((it, i) => <li key={i}>{it}</li>)}</ul></Section>
      ))}

      {report.weeks.length > 0 && (
        <Section title="Week by week">
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Week by week table">
            <table className="w-full text-base text-left tabular-nums">
              <thead><tr className="text-stone-300">{['Week', 'Feeds', 'Sleep per day', 'Crying per day', 'Night wakings'].map(h => <th key={h} scope="col" className="pr-4 py-1.5 font-semibold align-bottom">{h}</th>)}</tr></thead>
              <tbody>{report.weeks.map(w => <tr key={w.weekIndex} className="border-t border-stone-700"><th scope="row" className="pr-4 py-2">{w.weekIndex + 1}</th><td className="pr-4">{w.feeds}</td><td className="pr-4">{w.sleepHoursPerDay} h</td><td className="pr-4">{w.cryingMinutesPerDay} min</td><td>{w.nightWakings}</td></tr>)}</tbody>
            </table>
          </div>
        </Section>
      )}

      <Section title="What now?">
        <button type="button" onClick={onKeepGoing} className={primaryButton}>Keep caring for {baby.name}</button>
        <button type="button" onClick={() => (confirmReset ? onStartAgain() : setConfirmReset(true))} className={`w-full min-h-12 px-5 rounded-full text-base font-semibold ${confirmReset ? 'bg-lamp text-ink' : 'bg-stone-800 text-stone-100 hover:bg-stone-700'}`}>
          {confirmReset ? `Yes, put ${baby.name}'s book on the shelf` : 'Start again with a new baby'}
        </button>
        {confirmReset && <p className="text-base text-lamp">{baby.name}'s pictures, film and letter stay on the shelf. The timeline and diary don't, and you can't come back to looking after {baby.name} unless you download a backup from Settings first.</p>}
      </Section>
      <p className="text-sm text-stone-300">These summaries are for looking back. They are not a verdict on you as a parent.</p>
    </div>
  );
};
