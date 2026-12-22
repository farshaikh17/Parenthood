/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { DifficultyMode, HouseholdType, Parent } from '../types';
import { TOGETHER_URL } from '../share/store';
import { Choices, Section, Toggle, field, primaryButton } from '../components/ui';

export interface Carers {
  householdType: HouseholdType;
  parents: Parent[];
  difficulty: DifficultyMode;
  nighttimeAlerts: boolean;
}

const WORK: { value: Parent['workStatus']; label: string }[] = [
  { value: 'parental_leave', label: 'On parental leave' },
  { value: 'part_time', label: 'Working part time' },
  { value: 'full_time', label: 'Working full time' },
  { value: 'homemaker', label: 'At home' },
];

export const CarersScreen: React.FC<{ babyName: string; onNext: (carers: Carers) => void; onBack: () => void }> = ({ babyName, onNext, onBack }) => {
  const [household, setHousehold] = useState<HouseholdType>('two_parent');
  const [name, setName] = useState('');
  const [partner, setPartner] = useState('');
  const [work, setWork] = useState<Parent['workStatus']>('parental_leave');
  const [partnerWork, setPartnerWork] = useState<Parent['workStatus']>('full_time');
  const [difficulty, setDifficulty] = useState<DifficultyMode>('realistic');
  const [alerts, setAlerts] = useState(false);
  const two = household === 'two_parent';

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || (two && !partner.trim())) return;
    const parents: Parent[] = [{ id: 'parent_primary', name: name.trim(), role: two ? 'primary' : 'solo', workStatus: work, sleepDebtHours: 0, stressLevel: 25, confidence: 60, knowledgeScore: 50, energy: 90 }];
    if (two) parents.push({ id: 'parent_partner', name: partner.trim(), role: 'secondary', workStatus: partnerWork, sleepDebtHours: 0, stressLevel: 20, confidence: 55, knowledgeScore: 45, energy: 95 });
    onNext({ householdType: household, parents, difficulty, nighttimeAlerts: alerts });
  };

  const person = (id: string, label: string, value: string, set: (v: string) => void, job: Parent['workStatus'], setJob: (v: Parent['workStatus']) => void) => (
    <div className="grid gap-3 sm:grid-cols-2">
      <div>
        <label htmlFor={`${id}-name`} className="block mb-1.5 text-base font-semibold">{label}</label>
        <input id={`${id}-name`} type="text" maxLength={40} required pattern={'.*\\S.*'} title="Enter a name, not only spaces." autoComplete="off" value={value} onChange={e => set(e.target.value)} className={field} />
      </div>
      <div>
        <label htmlFor={`${id}-work`} className="block mb-1.5 text-base font-semibold">These days</label>
        <select id={`${id}-work`} value={job} onChange={e => setJob(e.target.value as Parent['workStatus'])} className={field}>
          {WORK.map(w => <option key={w.value} value={w.value}>{w.label}</option>)}
        </select>
      </div>
    </div>
  );

  return (
    <form onSubmit={submit} className="flex-1 min-h-0 overflow-y-auto px-5 py-5 text-stone-100">
      <div className="w-full max-w-xl mx-auto">
        <button type="button" aria-label="Back" onClick={onBack} className="grid place-items-center w-11 h-11 -ml-2 rounded-full text-stone-300 hover:bg-stone-800"><ArrowLeft className="w-6 h-6" /></button>
        <h1 className="mt-2 text-3xl font-bold leading-tight [overflow-wrap:anywhere]">Who's looking after {babyName || 'the baby'}?</h1>

        <div className="py-5 space-y-5">
          <Choices label="Household" value={household} onPick={setHousehold} options={[{ key: 'two_parent', label: 'Two of us', note: TOGETHER_URL ? 'On one phone, or one each' : 'You can hand over' }, { key: 'single', label: 'Just me', note: 'Every waking is yours' }]} />
          {person('parent', 'Your name', name, setName, work, setWork)}
          {two && person('partner', "The other parent's name", partner, setPartner, partnerWork, setPartnerWork)}
        </div>

        <Section level="h2" title="How hard should it be?">
          <Choices label="Difficulty" value={difficulty} onPick={setDifficulty} options={[{ key: 'realistic', label: 'Realistic', note: 'Demanding but manageable' }, { key: 'hardcore', label: 'Hardcore', note: 'Harder nights, slower to settle' }]} />
        </Section>
        <Toggle id="night-alerts" label="Night alerts" checked={alerts} onChange={setAlerts} note={`A dark screen and crying if ${babyName || 'the baby'} wakes at night. Only while the app is open.`} />
        <button type="submit" className={`${primaryButton} mt-4`}>Meet {babyName || 'your baby'}</button>
      </div>
    </form>
  );
};
