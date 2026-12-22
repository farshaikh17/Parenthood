/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { FullScene } from './FullScene';

/** The letter, on paper. */
export const Letter: React.FC<{ to: string; lines: string[]; from: string; action: string; onClose: () => void }> = ({ to, lines, from, action, onClose }) => (
  <FullScene label={`A letter to ${to}`} onEscape={onClose} className="overflow-y-auto">
    <div className="min-h-full px-4 py-8 grid place-items-center">
      <article tabIndex={-1} className="story-in w-full max-w-lg bg-[#fffdf6] text-ink rounded-sm px-6 py-8 sm:px-10 sm:py-11 -rotate-[.4deg] [overflow-wrap:anywhere]">
        <h2 className="font-story text-2xl font-bold">Dear {to},</h2>
        {lines.map((l, i) => <p key={i} className="mt-4 font-story text-lg leading-relaxed">{l}</p>)}
        <p className="mt-7 font-story text-lg">With all of it,<br /><strong className="text-2xl">{from}</strong></p>
      </article>
      <button type="button" data-autofocus onClick={onClose} className="mt-8 min-h-14 px-8 rounded-full bg-lamp hover:bg-lamp-deep text-ink font-story text-xl font-bold [overflow-wrap:anywhere]">{action}</button>
    </div>
  </FullScene>
);
