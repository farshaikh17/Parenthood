/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useId } from 'react';

export const primaryButton = 'w-full min-h-14 px-6 py-3 rounded-full bg-lamp hover:bg-lamp-deep text-ink font-story text-xl font-bold [overflow-wrap:anywhere]';
export const quietButton = 'min-h-11 px-5 rounded-full bg-stone-700 hover:bg-stone-600 text-stone-100 text-base font-semibold';
export const field = 'w-full min-h-12 px-4 rounded-lg bg-stone-950 border border-stone-600 text-base text-stone-50 placeholder:text-stone-400';
export const page = 'w-full max-w-3xl mx-auto min-h-0 flex-1 overflow-y-auto px-4 md:px-6 pt-2 pb-8 text-stone-100';

/** A titled stretch of a page. Space separates sections, not boxes. */
export const Section: React.FC<{ title: string; note?: React.ReactNode; level?: 'h2' | 'h3'; children?: React.ReactNode }> = ({ title, note, level: Heading = 'h3', children }) => (
  <section className="py-5 space-y-3">
    <div>
      <Heading className="text-lg font-bold">{title}</Heading>
      {note && <p className="text-base leading-relaxed text-stone-300">{note}</p>}
    </div>
    {children}
  </section>
);

/** Pick one of a few. */
export function Choices<T extends string | number>({ label, options, value, onPick }: { label: string; options: { key: T; label: string; note?: string }[]; value: T | null; onPick: (key: NoInfer<T>) => void }) {
  return (
    <div role="group" aria-label={label} className={`grid gap-2 ${options.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
      {options.map(o => (
        <button key={String(o.key)} type="button" aria-pressed={value === o.key} onClick={() => onPick(o.key)} className={`min-h-12 px-3 py-2.5 rounded-lg text-left ${value === o.key ? 'bg-lamp text-ink' : 'bg-stone-800 text-stone-100 hover:bg-stone-700'}`}>
          <span className="block text-base font-bold leading-tight">{o.label}</span>
          {o.note && <span className={`block mt-0.5 text-sm leading-snug ${value === o.key ? 'text-ink' : 'text-stone-300'}`}>{o.note}</span>}
        </button>
      ))}
    </div>
  );
}

export const Toggle: React.FC<{ id?: string; label: string; note?: React.ReactNode; checked: boolean; onChange: (on: boolean) => void }> = ({ id, label, note, checked, onChange }) => {
  const own = useId(), input = id ?? own;
  return (
    <div className="flex items-start gap-4 py-4">
      <label htmlFor={input} className="flex-1 cursor-pointer">
        <span className="block font-story text-lg font-bold">{label}</span>
        {note && <span className="block text-base leading-relaxed text-stone-300">{note}</span>}
      </label>
      <span className="relative shrink-0 mt-1 w-14 h-8">
        <input id={input} type="checkbox" role="switch" checked={checked} onChange={e => onChange(e.target.checked)} className="peer absolute inset-0 w-full h-full appearance-none rounded-full bg-stone-600 checked:bg-lamp cursor-pointer" />
        <span aria-hidden="true" className="pointer-events-none absolute top-1 left-1 w-6 h-6 rounded-full bg-stone-50 peer-checked:bg-ink peer-checked:translate-x-6 transition-transform" />
      </span>
    </div>
  );
};

export const Meter: React.FC<{ label: string; value: string; percent: number; worry?: boolean }> = ({ label, value, percent, worry }) => (
  <div>
    <div className="flex flex-wrap justify-between gap-x-2 text-base"><span className="text-stone-300 [overflow-wrap:normal]">{label}</span><span className="font-bold whitespace-nowrap">{value}</span></div>
    <div className="mt-1 h-2 rounded-full bg-stone-950 overflow-hidden"><div className={`h-full rounded-full ${worry ? 'bg-rose-400' : 'bg-teal-400'}`} style={{ width: `${Math.max(0, Math.min(100, percent))}%` }} /></div>
  </div>
);
