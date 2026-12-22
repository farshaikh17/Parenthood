/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import type { ShelfBook } from '../simulation/shelf';
import { Baby, TemperamentType, UnitSystem } from '../types';
import { TEMPERAMENTS } from '../simulation/initialData';
import { inchesToCm, lbsOzToGrams } from '../utils/units';
import { createPersonality } from '../simulation/personality';
import { BabyFigure, ToddlerFigure } from '../scene/BabyFigure';
import { HAIR_COLOUR_KEYS, HAIR_COLOURS, HAIR_STYLE_KEYS, HAIR_STYLES, OUTFIT_KEYS, OUTFITS, randomAppearance, SKIN_KEYS, SKIN_TONES } from '../scene/appearance';
import { ArrowLeft } from 'lucide-react';
import { Choices, field, primaryButton } from '../components/ui';

interface CreateBabyScreenProps {
  unitSystem: UnitSystem;
  /** Babies looked after before. One of them can be the big brother or sister. */
  books: ShelfBook[];
  onComplete: (baby: Baby) => void;
  onUnitsChange: (units: UnitSystem) => void;
  onBack: () => void;
}

const TEMPERAMENT_KEYS = Object.keys(TEMPERAMENTS) as TemperamentType[];

function Swatches<T extends string>({ label, options, value, onPick }: { label: string; options: { key: T; label: string; colour: string }[]; value: T; onPick: (key: T) => void }) {
  return (
    <div role="group" aria-label={label}>
      <p className="mb-2 text-base font-semibold" aria-hidden="true">{label}</p>
      <div className="flex gap-3.5 pl-1">
        {options.map(o => (
          <button key={o.key} type="button" aria-label={o.label} aria-pressed={value === o.key} onClick={() => onPick(o.key)} style={{ background: o.colour }} className={`w-11 h-11 rounded-full ring-offset-4 ring-offset-stone-900 ${value === o.key ? 'ring-[3px] ring-lamp' : ''}`} />
        ))}
      </div>
    </div>
  );
}

export const CreateBabyScreen: React.FC<CreateBabyScreenProps> = ({ books, unitSystem, onUnitsChange, onComplete, onBack }) => {
  const metric = unitSystem === 'metric';
  const [name, setName] = useState<string>('');
  const [sex, setSex] = useState<Baby['sex']>('girl');
  const [weightLbs, setWeightLbs] = useState<string>('7');
  const [weightOz, setWeightOz] = useState<string>('6');
  const [weightGrams, setWeightGrams] = useState<string>('3350');
  const [lengthInches, setLengthInches] = useState<string>('19.5');
  const [lengthCm, setLengthCm] = useState<string>('49.5');
  // Null means nobody has picked: it is drawn at random and never shown
  const [temperament, setTemperament] = useState<TemperamentType | null>(null);
  const [appearance, setAppearance] = useState(randomAppearance);
  const [siblingId, setSiblingId] = useState('');
  const sibling = books.find(b => b.id === siblingId);
  const [showMore, setShowMore] = useState(false);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!e.currentTarget.checkValidity() || !name.trim()) return;

    const grams = metric ? Math.round(Number(weightGrams)) : lbsOzToGrams(Number(weightLbs), Number(weightOz));
    const cm = metric ? Math.round(Number(lengthCm) * 10) / 10 : inchesToCm(Number(lengthInches));

    const nature = temperament ?? TEMPERAMENT_KEYS[Math.floor(Math.random() * TEMPERAMENT_KEYS.length)];
    const newBaby: Baby = {
      id: `baby_${Date.now()}`,
      name: name.trim(),
      sex,
      birthWeightGrams: grams,
      birthLengthCm: cm,
      temperament: nature,
      currentWeightGrams: grams,
      currentLengthCm: cm,
      birthTimestamp: Date.now(),
      developmentalAgeDays: 0,
      appearance,
      ...(sibling && { sibling: { name: sibling.name, look: sibling.look } }),
      personality: createPersonality(nature, Math.floor(Math.random() * 2 ** 31))
    };

    onComplete(newBaby);
  };

  return (
    <form onSubmit={handleSubmit} className="flex-1 min-h-0 overflow-y-auto px-5 py-5 text-stone-100">
      <div className="w-full max-w-3xl mx-auto">
        <button type="button" aria-label="Back" onClick={onBack} className="grid place-items-center w-11 h-11 -ml-2 rounded-full text-stone-300 hover:bg-stone-800"><ArrowLeft className="w-6 h-6" /></button>
        <h1 className="mt-2 mb-5 text-3xl font-bold leading-tight">Who's arriving?</h1>

        <div className="grid gap-6 sm:grid-cols-[17rem_1fr] items-start">
          <div className="sm:sticky sm:top-0">
            <svg viewBox="-110 -118 220 238" className="w-full max-w-60 sm:max-w-none mx-auto rounded-[2rem] bg-[#a9d6d0]" role="img" aria-label="Your baby">
              <ellipse cx="0" cy="44" rx="104" ry="80" fill="#fffdf4" />
              <BabyFigure look={appearance} mood="quiet_alert" stage="newborn" />
            </svg>
            <button type="button" onClick={() => setAppearance(randomAppearance())} className="block mx-auto mt-2 min-h-11 px-4 text-base text-stone-200 underline underline-offset-4">Surprise me</button>
          </div>

          <div className="space-y-5">
            <div>
              <label htmlFor="baby-name" className="block mb-1.5 text-base font-semibold">Name</label>
              <input id="baby-name" type="text" maxLength={40} required pattern={'.*\\S.*'} title="Enter a name, not only spaces." autoComplete="off" value={name} onChange={e => setName(e.target.value)} className={`${field} font-story text-xl`} />
            </div>
            <Choices label="Sex" value={sex} onPick={setSex} options={[{ key: 'girl', label: 'Girl' }, { key: 'boy', label: 'Boy' }, { key: 'surprise', label: 'Surprise' }]} />
            {books.length > 0 && (
              <div className="space-y-2">
                <label htmlFor="sibling" className="block text-base font-semibold">Is there an older child at home?</label>
                <select id="sibling" value={siblingId} onChange={e => setSiblingId(e.target.value)} className={field}>
                  <option value="">No, just the baby</option>
                  {books.map(b => <option key={b.id} value={b.id}>{b.name}, who is on the shelf</option>)}
                </select>
                {sibling && (
                  <div className="flex items-center gap-4 rounded-2xl bg-stone-800 px-4 py-3">
                    <svg viewBox="-62 -170 124 178" className="h-28 shrink-0" aria-hidden="true"><ToddlerFigure look={sibling.look} waving /></svg>
                    <p className="text-base leading-relaxed text-stone-200 [overflow-wrap:anywhere]">{sibling.name} is two and a half now, and has a great deal to say about this.</p>
                  </div>
                )}
              </div>
            )}
            <Swatches label="Skin" options={SKIN_KEYS.map(k => ({ key: k, label: SKIN_TONES[k].label, colour: SKIN_TONES[k].base }))} value={appearance.skin} onPick={skin => setAppearance(a => ({ ...a, skin }))} />
            <div role="group" aria-label="Hair">
              <p className="mb-2 text-base font-semibold" aria-hidden="true">Hair</p>
              <div className="flex flex-wrap gap-2">
                {HAIR_STYLE_KEYS.map(k => <button key={k} type="button" aria-pressed={appearance.hair === k} onClick={() => setAppearance(a => ({ ...a, hair: k }))} className={`min-h-11 px-4 rounded-full text-base font-semibold ${appearance.hair === k ? 'bg-lamp text-ink' : 'bg-stone-800 text-stone-100 hover:bg-stone-700'}`}>{HAIR_STYLES[k]}</button>)}
              </div>
            </div>
            <Swatches label="Hair colour" options={HAIR_COLOUR_KEYS.map(k => ({ key: k, label: HAIR_COLOURS[k].label, colour: HAIR_COLOURS[k].fill }))} value={appearance.hairColour} onPick={hairColour => setAppearance(a => ({ ...a, hairColour }))} />
            <Swatches label="Clothes" options={OUTFIT_KEYS.map(k => ({ key: k, label: OUTFITS[k].label, colour: OUTFITS[k].base }))} value={appearance.outfit} onPick={outfit => setAppearance(a => ({ ...a, outfit }))} />

            <div>
              <button type="button" aria-expanded={showMore} onClick={() => setShowMore(v => !v)} className="min-h-11 text-base text-stone-200 underline underline-offset-4">{showMore ? 'Fewer details' : 'Birth weight, length and temperament'}</button>
              {showMore && (
                <div className="mt-3 space-y-5">
                  <Choices label="Measurement units" value={unitSystem} onPick={onUnitsChange} options={[{ key: 'imperial', label: 'Pounds and inches' }, { key: 'metric', label: 'Grams and cm' }]} />
                  <div className="flex flex-wrap gap-x-6 gap-y-3">
                    {metric ? (
                      <label className="flex items-center gap-2 text-base"><input type="number" required min="1500" max="6000" step="1" aria-label="Birth weight in grams" value={weightGrams} onChange={e => setWeightGrams(e.target.value)} className={`${field} max-w-24 text-center`} />g</label>
                    ) : (
                      <>
                        <label className="flex items-center gap-2 text-base"><input type="number" required min="4" max="12" step="1" aria-label="Birth weight in pounds" value={weightLbs} onChange={e => setWeightLbs(e.target.value)} className={`${field} max-w-24 text-center`} />lb</label>
                        <label className="flex items-center gap-2 text-base"><input type="number" required min="0" max="15" step="1" aria-label="Birth weight in ounces" value={weightOz} onChange={e => setWeightOz(e.target.value)} className={`${field} max-w-24 text-center`} />oz</label>
                      </>
                    )}
                    {metric
                      ? <label className="flex items-center gap-2 text-base"><input type="number" required min="40" max="60" step="0.1" aria-label="Birth length in centimeters" value={lengthCm} onChange={e => setLengthCm(e.target.value)} className={`${field} max-w-24 text-center`} />cm</label>
                      : <label className="flex items-center gap-2 text-base"><input type="number" required min="16" max="24" step="0.1" aria-label="Birth length in inches" value={lengthInches} onChange={e => setLengthInches(e.target.value)} className={`${field} max-w-24 text-center`} />in</label>}
                  </div>
                  <div className="space-y-2">
                    <p className="text-base text-stone-300">Temperament is a surprise unless you choose it here. Not knowing is more like real life.</p>
                    <Choices label="Temperament" value={temperament} onPick={setTemperament} options={[{ key: null as unknown as TemperamentType, label: 'A surprise' }, ...TEMPERAMENT_KEYS.map(k => ({ key: k, label: TEMPERAMENTS[k].label }))]} />
                  </div>
                </div>
              )}
            </div>
            <button type="submit" className={primaryButton}>Next</button>
          </div>
        </div>
      </div>
    </form>
  );
};
