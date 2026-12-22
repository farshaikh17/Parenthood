/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useId, useLayoutEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { Baby, BabyState, UnitSystem } from '../types';
import { feedSliderConfig, feedSliderValue, formatVolume } from '../utils/units';
import { getDevelopmentalAgeDays } from '../simulation/clock';
import { SELF_CARE_NOTE } from '../content/copy';
import { EducationalCard } from './EducationalCard';

/** Only care with a real choice in it opens a sheet. Everything else happens straight away. */
export const needsSheet = (actionType: string) => ['feed', 'feed_solids', 'parent_break'].includes(actionType);

/** A typical simulated bottle for the baby's age, in ml. Not feeding advice. */
export const usualBottleMl = (ageDays: number) => (ageDays < 7 ? 60 : ageDays < 30 ? 90 : ageDays < 90 ? 120 : 150);

const NURSING = [
  { id: 'short', label: 'A short one', ml: 45 },
  { id: 'usual', label: 'The usual', ml: 90 },
  { id: 'long', label: 'A long one', ml: 130 },
];
const FOODS = [
  { label: 'Sweet potato', value: 'sweet potato puree', colour: '#e8762c' },
  { label: 'Carrot', value: 'carrot puree', colour: '#f39a35' },
  { label: 'Avocado', value: 'smooth avocado', colour: '#8db75a' },
  { label: 'Baby cereal', value: 'iron-fortified cereal', colour: '#e3c48f' },
];

interface CareSheetProps {
  actionType: string | null;
  baby: Baby;
  babyState: BabyState;
  unitSystem: UnitSystem;
  onClose: () => void;
  onStart: (actionType: string, params?: any) => void;
}

const choice = (on: boolean) => `min-h-12 px-3 py-2.5 rounded-lg text-base font-semibold ${on ? 'bg-lamp text-ink' : 'bg-stone-800 text-stone-200 hover:bg-stone-700'}`;

export const CareSheet: React.FC<CareSheetProps> = ({ actionType, baby, babyState, unitSystem, onClose, onStart }) => {
  const dialog = useRef<HTMLDialogElement>(null), title = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const slider = feedSliderConfig(unitSystem);
  const usual = usualBottleMl(getDevelopmentalAgeDays(baby));
  const [method, setMethod] = useState<'bottle' | 'nursing'>('bottle');
  // In ml, so a change of units can't change the feed. Null follows the usual amount for the baby's age.
  const [bottleMl, setBottleMl] = useState<number | null>(null);
  const [nursing, setNursing] = useState('usual');
  const [food, setFood] = useState(FOODS[0].value);
  const open = actionType !== null;

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!open || !element) return;
    const opener = document.activeElement;
    element.showModal();
    title.current?.focus();
    return () => {
      element.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, [open]);

  if (!actionType) return null;
  const amount = feedSliderValue(bottleMl ?? usual, unitSystem), amountMl = slider.toMl(amount), amountText = formatVolume(amountMl, unitSystem);
  const heading = actionType === 'feed' ? `Feed ${baby.name}` : actionType === 'feed_solids' ? 'A first taste' : 'Ten minutes for you';
  const go = 'w-full min-h-13 px-5 py-3 rounded-full bg-lamp hover:bg-lamp-deep text-ink font-story text-lg font-bold';

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={e => { e.preventDefault(); onClose(); }}
      onClick={e => { if (e.target === dialog.current) onClose(); }}
      className="fixed inset-x-0 bottom-0 top-auto m-0 mx-auto w-full max-w-md max-h-[88dvh] overflow-y-auto bg-stone-900 text-stone-100 rounded-t-3xl sm:inset-y-0 sm:my-auto sm:rounded-3xl p-0 backdrop:bg-stone-950/70"
    >
      <div className="p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] space-y-5">
        <div className="flex items-center justify-between gap-3">
          <h2 id={titleId} ref={title} tabIndex={-1} className="text-2xl font-bold [overflow-wrap:anywhere]">{heading}</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="shrink-0 grid place-items-center w-11 h-11 rounded-full bg-stone-800 hover:bg-stone-700"><X className="w-5 h-5" /></button>
        </div>

        {actionType === 'feed' && (
          <>
            {babyState.isSleeping && <p className="text-base text-stone-300">{baby.name} is asleep right now.</p>}
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="How">
              <button type="button" aria-pressed={method === 'bottle'} onClick={() => setMethod('bottle')} className={choice(method === 'bottle')}>Bottle</button>
              <button type="button" aria-pressed={method === 'nursing'} onClick={() => setMethod('nursing')} className={choice(method === 'nursing')}>Breast</button>
            </div>
            {method === 'bottle' ? (
              <div>
                <p className="font-story text-3xl font-bold text-lamp" aria-hidden="true">{amountText}</p>
                <input
                  type="range" aria-label="How much milk" aria-valuetext={amountText}
                  min={slider.min} max={slider.max} step={slider.step} value={amount}
                  onChange={e => setBottleMl(slider.toMl(parseFloat(e.target.value)))}
                  className="w-full h-11 accent-lamp cursor-pointer"
                />
                <p className="text-sm text-stone-300">Formula or expressed milk. How much is a guess you get better at.</p>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="grid grid-cols-3 gap-2" role="group" aria-label="How long a feed">
                  {NURSING.map(o => <button key={o.id} type="button" aria-pressed={nursing === o.id} onClick={() => setNursing(o.id)} className={choice(nursing === o.id)}>{o.label}</button>)}
                </div>
                <p className="text-sm text-stone-300">You can't see how much they took. You go by how they seem afterwards.</p>
              </div>
            )}
            <button type="button" className={go} onClick={() => onStart('feed', { method, amountMl: method === 'bottle' ? amountMl : NURSING.find(o => o.id === nursing)!.ml })}>
              {method === 'bottle' ? `Give ${amountText}` : 'Start feeding'}
            </button>
          </>
        )}

        {actionType === 'feed_solids' && (
          <>
            <p className="text-base leading-relaxed text-stone-300">Small tastes alongside milk. With a real baby this starts at around 6 months, and your health visitor or doctor can help you decide when.</p>
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Food">
              {FOODS.map(f => (
                <button key={f.value} type="button" aria-pressed={food === f.value} onClick={() => setFood(f.value)} className={`${choice(food === f.value)} flex items-center gap-2.5 text-left`}>
                  <span aria-hidden="true" className="w-6 h-6 shrink-0 rounded-full" style={{ background: f.colour }} />{f.label}
                </button>
              ))}
            </div>
            <button type="button" className={go} onClick={() => onStart('feed_solids', { foodType: food })}>Offer a spoonful</button>
          </>
        )}

        {actionType === 'parent_break' && (
          <>
            <p className="text-base leading-relaxed text-stone-300">Put {baby.name} somewhere safe and sit down. It takes the edge off. It doesn't make the next feed go away.</p>
            <EducationalCard item={SELF_CARE_NOTE} />
            <button type="button" className={go} onClick={() => onStart('parent_break')}>Take a break</button>
          </>
        )}
      </div>
    </dialog>
  );
};
