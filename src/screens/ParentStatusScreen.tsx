/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Baby, BabyState, CareActionRecord, DayLog, Parent, ScoreReport, SimulationEvent, UserProfile } from '../types';
import { buildMemorySummary, memoryToSentences } from '../simulation/memory';
import { Meter, Section, page, quietButton } from '../components/ui';
import { EducationalCard } from '../components/EducationalCard';
import { EDUCATIONAL_TOPICS } from '../content/copy';

interface ParentStatusScreenProps {
  parents: Parent[];
  userProfile: UserProfile;
  scoreReport: ScoreReport;
  baby?: Baby;
  babyState?: BabyState;
  onSwitchActiveParent: (parentId: string) => void;
  onOpenSelfCare: () => void;
  actionRecords?: CareActionRecord[];
  events?: SimulationEvent[];
  dayLogs?: DayLog[];
  /** Each parent has their own phone, so there's no handing over. */
  shared?: boolean;
  together?: React.ReactNode;
}

const WORK: Record<Parent['workStatus'], string> = { parental_leave: 'On parental leave', part_time: 'Working part time', full_time: 'Working full time', homemaker: 'At home' };

export const ParentStatusScreen: React.FC<ParentStatusScreenProps> = ({
  parents,
  userProfile,
  scoreReport,
  baby,
  babyState,
  onSwitchActiveParent,
  onOpenSelfCare,
  actionRecords = [],
  events = [],
  dayLogs = [],
  shared = false,
  together,
}) => {
  const memorySentences = baby && babyState ? memoryToSentences(baby.name, buildMemorySummary(baby, babyState, parents, actionRecords, events, dayLogs)) : [];
  const activeParent = parents.find(p => p.id === userProfile.activeParentId) || parents[0];

  return (
    <div className={page}>
      <h2 className="sr-only">How everyone is holding up</h2>
      {together}
      <div className={`grid gap-5 ${parents.length > 1 ? 'md:grid-cols-2' : ''}`}>
        {parents.map(p => {
          const here = p.id === activeParent.id;
          const stats = babyState?.caregiverEffectiveness?.[p.id];
          const known = stats && stats.sootheAttempts > 0;
          return (
            <section key={p.id} className="rounded-xl bg-stone-800 p-4 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-2xl font-bold leading-tight [overflow-wrap:anywhere]">{p.name}</h3>
                  <p className="text-base text-stone-300">{WORK[p.workStatus]}{here && parents.length > 1 ? (shared ? '. You, on this phone' : ', looking after the baby now') : ''}</p>
                </div>
                {!here && !shared && <button type="button" onClick={() => onSwitchActiveParent(p.id)} className={`${quietButton} shrink-0`}>Hand over</button>}
              </div>
              <div className="grid grid-cols-2 gap-x-5 gap-y-3">
                <Meter label="Energy" value={`${Math.round(p.energy)}%`} percent={p.energy} worry={p.energy < 35} />
                <Meter label="Stress" value={`${Math.round(p.stressLevel)}%`} percent={p.stressLevel} worry={p.stressLevel > 60} />
                <Meter label="Lost sleep" value={`${p.sleepDebtHours.toFixed(1)} h`} percent={p.sleepDebtHours * 10} worry={p.sleepDebtHours > 5} />
                <Meter label="Confidence" value={`${Math.round(p.confidence)}%`} percent={p.confidence} />
              </div>
              <p className="text-base leading-snug text-stone-200">
                {known
                  ? `${baby?.name ?? 'The baby'} has settled with ${p.name} ${stats.sootheSuccesses} time${stats.sootheSuccesses === 1 ? '' : 's'} out of ${stats.sootheAttempts}, usually in about ${stats.avgTimeToComfortMinutes} min.`
                  : `${baby?.name ?? 'The baby'} and ${p.name} are still getting to know each other.`}
              </p>
            </section>
          );
        })}
      </div>

      <Section title={`What ${baby?.name ?? 'the baby'} has learned about you`} note={memorySentences.length === 0 ? 'Nothing yet. Patterns show up after a few days of care.' : undefined}>
        {memorySentences.length > 0 && <ul className="space-y-2 text-base leading-relaxed">{memorySentences.map((t, i) => <li key={i}>{t}</li>)}</ul>}
      </Section>

      {userProfile.householdType === 'two_parent' && parents.length >= 2 && (
        <Section title="Sharing the load" note="How evenly the work and the broken nights are shared between you. An observation, not a judgement.">
          <Meter label="Balance" value={`${scoreReport.relationshipScore}%`} percent={scoreReport.relationshipScore} />
        </Section>
      )}

      <Section title="Need ten minutes?" note="Step away. It helps a little, and the work is still there after.">
        <button type="button" onClick={onOpenSelfCare} className={quietButton}>Take a break</button>
      </Section>

      <EducationalCard item={EDUCATIONAL_TOPICS[4]} />
      <p className="mt-5 text-sm text-stone-300">Everything here describes the simulation. It doesn't measure whether anyone is ready to be a parent.</p>
    </div>
  );
};
