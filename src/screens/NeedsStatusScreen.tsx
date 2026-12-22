/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Baby, BabyState, DayLog, ScoreReport, UnitSystem } from '../types';
import { formatLength, formatWeight, formatWeightDelta } from '../utils/units';
import { Meter, page, quietButton } from '../components/ui';
import { EducationalCard } from '../components/EducationalCard';
import { EDUCATIONAL_TOPICS, HEALTH_NOTE } from '../content/copy';
import { SOLIDS_MIN_AGE_DAYS } from '../simulation/engine';
import { getDevelopmentalAgeDays } from '../simulation/clock';
import { FOODS, verdict } from '../content/foods';
import { discoveries } from '../simulation/discoveries';

interface NeedsStatusScreenProps {
  baby: Baby;
  babyState: BabyState;
  scoreReport: ScoreReport;
  simulatedTimeMs: number;
  unitSystem: UnitSystem;
  dayLogs: DayLog[];
  onOpenAction: (actionType: string) => void;
}

export const NeedsStatusScreen: React.FC<NeedsStatusScreenProps> = ({
  baby,
  babyState,
  scoreReport,
  simulatedTimeMs,
  unitSystem,
  dayLogs,
  onOpenAction
}) => {
  const ageDays = getDevelopmentalAgeDays(baby);
  const learned = discoveries(baby, dayLogs);
  const tried = FOODS.filter(f => verdict(baby, f.id) !== 'new');
  const known = learned.filter(d => d.finding).length;

  const needs = [
    { label: 'Hunger', value: babyState.hunger, worry: babyState.hunger > 60, action: 'feed', verb: 'Feed' },
    ...(ageDays >= SOLIDS_MIN_AGE_DAYS ? [{ label: 'Interest in solids', value: babyState.solidFoodHunger || 0, worry: false, action: 'feed_solids', verb: 'Offer' }] : []),
    { label: 'Tiredness', value: babyState.sleepiness, worry: babyState.sleepiness > 75, action: babyState.isSleeping ? 'cuddle' : 'put_to_sleep', verb: babyState.isSleeping ? 'Hold' : 'Try the cot' },
    { label: 'Nappy', value: babyState.diaperSoiled, worry: babyState.diaperSoiled > 50, action: 'change_diaper', verb: 'Change' },
    { label: 'Wind', value: babyState.gasDiscomfort, worry: babyState.gasDiscomfort > 50, action: 'burp', verb: 'Burp' },
    { label: 'Comfort', value: babyState.comfort, worry: babyState.comfort < 40, action: 'cuddle', verb: 'Cuddle' },
  ];

  return (
    <div className={`${page} space-y-7`}>
      
      <section className="space-y-4 pb-2">
        <div>
          <h2 className="text-2xl font-bold">What you've learned about {baby.name}</h2>
          <p className="text-base text-stone-300">
            {known === 0 ? 'Every baby is different. You find out who they are by looking after them.' : known === learned.length ? `You know ${baby.name} about as well as anyone could.` : `${known} of ${learned.length} so far. The rest comes with time together.`}
          </p>
        </div>
        <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
          {learned.map(d => (
            <div key={d.id}>
              <dt className={`font-story text-lg font-semibold ${d.finding ? 'text-lamp' : 'text-stone-300'}`}>{d.title}</dt>
              <dd className={`text-base leading-snug ${d.finding ? 'text-stone-100' : 'text-stone-300'}`}>
                {d.finding ?? d.hint}
                {!d.finding && (
                  <span className="mt-2 block h-1.5 rounded-full bg-stone-800 overflow-hidden" aria-hidden="true">
                    <span className="block h-full rounded-full bg-lamp" style={{ width: `${d.progress * 100}%` }} />
                  </span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {tried.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold">At the table</h2>
          <ul className="flex flex-wrap gap-x-5 gap-y-2.5 text-base">
            {tried.map(f => <li key={f.id} className="flex items-center gap-2"><span aria-hidden="true" className="w-5 h-5 rounded-full" style={{ background: f.colour }} />{f.label}<span className="text-stone-300">{{ loves: 'a favourite', likes: 'won over', unsure: 'still deciding', new: '' }[verdict(baby, f.id)]}</span></li>)}
          </ul>
        </section>
      )}

      {/* Minimal, honest health: only mild episodes, described by what you'd notice */}
      {babyState.healthState !== 'healthy' && (babyState.healthUntil || 0) > simulatedTimeMs && (
        <div className="border-l-4 border-lamp pl-4">
          <span className="font-story text-lg font-bold block">
            {babyState.healthState === 'sniffles' ? 'A snuffly few days' : 'An unsettled tummy'}
          </span>
          <p className="text-base text-stone-300 leading-relaxed">
            {babyState.healthState === 'sniffles'
              ? `${baby.name} is blocked up: feeds are short and broken and sleep is lighter. It passes on its own in the simulation.`
              : `${baby.name} is windy and uncomfortable today. Burping and holding upright help a little.`}
          </p>
        </div>
      )}
      {babyState.healthState !== 'healthy' && <EducationalCard item={HEALTH_NOTE} />}

      <section className="space-y-2">
        <h2 className="text-lg font-bold">Growth</h2>
        <dl className="grid grid-cols-2 gap-4 text-base">
          <div>
            <dt className="text-stone-300">Weight</dt>
            <dd><span className="font-story text-2xl font-bold">{formatWeight(baby.currentWeightGrams, unitSystem)}</span><span className="block text-stone-300">{formatWeight(baby.birthWeightGrams, unitSystem)} at birth ({formatWeightDelta(baby.currentWeightGrams - baby.birthWeightGrams, unitSystem)})</span></dd>
          </div>
          <div>
            <dt className="text-stone-300">Length</dt>
            <dd><span className="font-story text-2xl font-bold">{formatLength(baby.currentLengthCm, unitSystem)}</span><span className="block text-stone-300">{formatLength(baby.birthLengthCm, unitSystem)} at birth</span></dd>
          </div>
        </dl>
        <p className="text-sm text-stone-300">A smooth simulated curve, not a real growth chart.</p>
      </section>

      {/* The answers, for anyone who wants them. Closed by default: reading the baby is the point. */}
      <details className="rounded-xl bg-stone-800 px-4 py-3">
        <summary className="cursor-pointer min-h-8 font-story text-lg font-bold">Stuck? Show the numbers</summary>
        <div className="mt-3 space-y-5">
          {needs.map(n => (
            <div key={n.label} className="flex items-end gap-4">
              <div className="flex-1"><Meter label={n.label} value={`${Math.round(n.value)}%`} percent={n.value} worry={n.worry} /></div>
              <button type="button" onClick={() => onOpenAction(n.action)} className={quietButton}>{n.verb}</button>
            </div>
          ))}
          <p className="text-sm text-stone-300">Overall wellbeing {scoreReport.babyWellbeingScore}%. These are the simulation's own values, not medical measurements.</p>
        </div>
      </details>

      <EducationalCard item={EDUCATIONAL_TOPICS[1]} />
    </div>
  );
};
