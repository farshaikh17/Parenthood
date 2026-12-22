/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { formatDevelopmentalAge } from '../simulation/clock';
import { getDevelopmentalStage } from '../simulation/engine';
import { ShelfBook } from '../simulation/shelf';
import { OUTFITS } from '../scene/appearance';
import { BabyFigure } from '../scene/BabyFigure';
import { FilmPlayer } from './MemoryFilm';
import { FullScene } from './FullScene';
import { Letter } from './Letter';
import { primaryButton, quietButton } from './ui';

/** Babies you have already looked after. Their books stay. */
export const BookShelf: React.FC<{ books: ShelfBook[]; onRemove: (id: string) => void }> = ({ books, onRemove }) => {
  const [openId, setOpenId] = useState<string | null>(null);
  const [show, setShow] = useState<'letter' | 'film' | null>(null);
  const [sure, setSure] = useState(false);
  const book = books.find(b => b.id === openId);
  const close = () => { setOpenId(null); setShow(null); setSure(false); };
  if (!books.length) return null;
  return (
    <section aria-label="On the shelf">
      <h2 className="text-lg font-bold">On the shelf</h2>
      <ul className="mt-3 flex flex-wrap items-end gap-1.5 border-b-[10px] border-[#8b5a3c] px-2">
        {books.map((b, i) => (
          <li key={b.id}><button type="button" onClick={() => setOpenId(b.id)} aria-label={`Open ${b.name}'s book`} className="block w-12 rounded-t-md px-1 py-3 text-ink font-story text-lg font-bold hover:-translate-y-1.5 transition-transform" style={{ background: OUTFITS[b.look.outfit].base, height: `${9 + (i % 3) * 0.7}rem` }}><span className="block h-full mx-auto truncate [writing-mode:vertical-rl]">{b.name}</span></button></li>
        ))}
      </ul>
      {book && !show && (
        <FullScene label={`${book.name}'s book`} onEscape={close} className="overflow-y-auto">
          <div className="min-h-full w-full max-w-md mx-auto px-6 py-8 flex flex-col justify-center gap-3">
            <svg viewBox="-130 -118 260 236" className="w-full max-h-[36dvh]" aria-hidden="true"><circle r="112" fill={OUTFITS[book.look.outfit].shade} /><g transform="scale(.82) translate(0 4)"><BabyFigure look={book.look} mood="playful" stage={getDevelopmentalStage(book.ageDays)} pose={book.ageDays >= 182 ? 'sit' : 'lie'} /></g></svg>
            <h2 className="text-4xl font-bold leading-tight [overflow-wrap:anywhere]">{book.name}</h2>
            <p className="text-lg text-stone-300">Arrived {new Date(book.born).toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' })}. Last seen {formatDevelopmentalAge(book.ageDays)}. {book.pictures.length} {book.pictures.length === 1 ? 'picture' : 'pictures'}.</p>
            {book.pictures.length > 0 && <button type="button" data-autofocus onClick={() => setShow('film')} className={`${primaryButton} mt-3`}>Watch the film</button>}
            <button type="button" onClick={() => setShow('letter')} className={`${quietButton} min-h-13`}>Read the letter</button>
            <button type="button" onClick={close} className={`${quietButton} min-h-13`}>Back to the shelf</button>
            <button type="button" onClick={() => { if (sure) { close(); onRemove(book.id); } else setSure(true); }} className={`min-h-12 rounded-full px-4 text-base ${sure ? 'bg-rose-800 text-white font-semibold' : 'text-stone-300 underline'}`}>{sure ? `Yes, throw ${book.name}'s book away for good` : 'Throw this book away'}</button>
          </div>
        </FullScene>
      )}
      {book && show === 'letter' && <Letter to={book.name} lines={book.letter} from={book.from} action="Close the letter" onClose={() => setShow(null)} />}
      {book && show === 'film' && <FilmPlayer name={book.name} look={book.look} pictures={book.pictures} totals={book.totals} ageDays={book.ageDays} onClose={() => setShow(null)} />}
    </section>
  );
};
