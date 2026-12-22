/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useId, useLayoutEffect, useRef, useState } from 'react';
import { Baby } from '../types';
import { KeepsakeArt } from '../scene/KeepsakeArt';
import { appearanceOf } from '../scene/appearance';
import { Keepsake } from '../scene/keepsakes';
import { pictureImage, saveImage } from '../utils/pictureImage';
import { soundFx } from '../utils/audio';

export const KeepsakeDialog: React.FC<{ baby: Baby; keepsake?: Keepsake; heading?: string; others?: number; note?: string; onNote?: (text: string) => void; onClose: () => void }> = ({ baby, keepsake, heading, others = 0, note = '', onNote, onClose: close }) => {
  const dialog = useRef<HTMLDialogElement>(null), art = useRef<SVGSVGElement>(null), title = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const [status, setStatus] = useState('');
  const [words, setWords] = useState(note);
  const noteId = useId();
  const onClose = () => { if (onNote && words.trim() !== note) onNote(words); close(); };

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const opener = document.activeElement;
    element.showModal();
    title.current?.focus();
    if (heading) soundFx.playFanfare();
    return () => {
      element.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);

  if (!keepsake || keepsake.day === null) return null;
  const line = `${baby.name}, day ${keepsake.day + 1}`;

  const save = async () => setStatus(await saveImage(() => pictureImage(art.current!, keepsake.title, line), `parenthood-${keepsake.id.replace(/_/g, '-')}.png`));

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={e => { e.preventDefault(); onClose(); }}
      className="m-auto w-[min(22rem,calc(100vw-2rem))] max-h-[94dvh] overflow-y-auto bg-transparent px-2 py-1 backdrop:bg-stone-950/85"
    >
      {heading && <p className="mb-4 text-center font-story text-2xl font-bold text-lamp">{heading}</p>}
      <div className="bg-[#fffdf6] text-ink p-4 pb-5 rounded-sm rotate-[-1.2deg]">
        <KeepsakeArt id={keepsake.id} look={appearanceOf(baby)} svgRef={art} className="w-full h-auto block" />
        <h2 id={titleId} ref={title} tabIndex={-1} className="mt-4 text-2xl font-bold leading-tight">{keepsake.title}</h2>
        <p className="font-story text-base [overflow-wrap:anywhere]">{line}</p>
        <p className="mt-2 text-base leading-snug">{keepsake.caption}</p>
      </div>
      {onNote && (
        <div className="mt-5">
          <label htmlFor={noteId} className="block font-story text-base font-semibold text-stone-100">Write on the back</label>
          <textarea id={noteId} rows={2} maxLength={280} value={words} onChange={e => setWords(e.target.value)} className="mt-1.5 w-full px-3.5 py-2.5 rounded-lg bg-stone-950 border border-stone-500 font-story text-lg leading-snug text-stone-50" />
        </div>
      )}
      {keepsake.note && <p className="mt-5 text-sm leading-relaxed text-stone-200">{keepsake.note}</p>}
      {others > 0 && <p className="mt-4 text-base text-stone-200">{others === 1 ? 'There is one more new picture' : `There are ${others} more new pictures`} in the book.</p>}
      <div className="mt-5 grid grid-cols-2 gap-3 pb-1">
        <button type="button" onClick={save} className="min-h-12 rounded-full bg-stone-700 hover:bg-stone-600 text-stone-100 font-semibold">Save picture</button>
        <button type="button" onClick={onClose} className="min-h-12 rounded-full bg-lamp hover:bg-lamp-deep text-ink font-bold">{heading ? 'Hang it up' : 'Close'}</button>
      </div>
      <p role="status" className="min-h-6 pt-2 text-center text-sm text-stone-200">{status}</p>
    </dialog>
  );
};
