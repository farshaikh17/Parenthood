/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Baby, Parent } from '../types';
import { contextFor, LifeMoment } from '../content/moments';
import { VignetteArt } from '../scene/VignetteArt';
import { FullScene } from './FullScene';
import { primaryButton } from './ui';

/** Life going on around the baby. No right answers, and closing it just puts it off. */
export const LifeMomentCard: React.FC<{ moment: LifeMoment; baby: Baby; parents: Parent[]; activeId: string; onChoose: (choice: string) => string; onClose: () => void }> = ({ moment, baby, parents, activeId, onChoose, onClose }) => {
  // Fixed when it opens, so the choice can't rewrite its own question
  const [words] = useState(() => moment.text(contextFor(baby, parents, activeId)));
  const [picked, setPicked] = useState<{ id: string; after: string } | null>(null);
  const label = moment.choices.find(c => c.id === picked?.id)?.label;
  return (
    <FullScene label={moment.title} onEscape={onClose} className="overflow-y-auto">
      <div className="min-h-full flex flex-col">
        <VignetteArt kind={moment.art} toy={moment.id === 'toy' ? picked?.id : undefined} className="block w-full h-[34dvh] min-h-40 shrink-0" fit />
        <div className="flex-1 w-full max-w-xl mx-auto px-6 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col">
          <h2 className="text-3xl sm:text-4xl font-bold leading-tight">{moment.title}</h2>
          {picked === null ? (
            <>
              <p className="mt-3 text-lg leading-relaxed text-stone-200 [overflow-wrap:anywhere]">{words}</p>
              <div className="mt-auto pt-6 space-y-2.5" role="group" aria-label="What do you do?">
                {moment.choices.map((c, i) => (
                  <button key={c.id} type="button" data-autofocus={i === 0 || undefined} onClick={() => setPicked({ id: c.id, after: onChoose(c.id) })} className="w-full min-h-14 px-5 py-3 rounded-2xl bg-stone-800 hover:bg-stone-700 text-left font-story text-lg font-semibold leading-snug [overflow-wrap:anywhere]">{c.label}</button>
                ))}
              </div>
            </>
          ) : (
            <div className="story-in flex-1 flex flex-col">
              <p className="mt-3 text-base text-stone-300">{label}</p>
              <p role="status" className="mt-2 font-story text-2xl leading-snug text-lamp [overflow-wrap:anywhere]">{picked.after}</p>
              {moment.note && <p className="mt-5 text-base leading-relaxed text-stone-300">{moment.note}</p>}
              <div className="mt-auto pt-6"><button type="button" autoFocus onClick={onClose} className={primaryButton}>Back to {baby.name}</button></div>
            </div>
          )}
        </div>
      </div>
    </FullScene>
  );
};
