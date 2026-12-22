/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { seasonAt } from '../scene/outside';
import { Nursery } from '../scene/Nursery';
import { randomAppearance } from '../scene/appearance';

const CALM = { rooting: false, lipSmacking: false, kneesUp: false, heavyNappy: false, rubbingEyes: false, snuffly: false };

export const WelcomeScreen: React.FC<{ onStart: () => void; onJoin?: () => void; children?: React.ReactNode }> = ({ onStart, onJoin, children }) => {
  const [look] = useState(randomAppearance);
  const [hour] = useState(() => new Date().getHours() + new Date().getMinutes() / 60);
  const [awake, setAwake] = useState(false);

  return (
    <div className="flex flex-col flex-1 text-stone-100">
      <div className="relative h-[max(17rem,48dvh)] overflow-hidden">
        <Nursery className="absolute inset-0 w-full h-full" look={look} mood={awake ? 'quiet_alert' : 'sleeping_deep'} stage="newborn" cues={CALM} hour={hour} season={seasonAt(Date.now())} />
        <button type="button" onClick={() => setAwake(v => !v)} aria-label={awake ? 'A baby, awake. Let them sleep.' : 'A sleeping baby. Wake them.'} className="absolute left-1/2 -translate-x-1/2 bottom-[4%] h-[56%] aspect-[3/4] rounded-[3rem] cursor-pointer" />
      </div>
      <div className="w-full max-w-xl mx-auto px-6 pt-6 pb-4 space-y-4">
        <h1 className="text-4xl sm:text-5xl font-bold leading-[1.05]">Parenthood</h1>
        <p className="font-story text-xl leading-snug">A baby is about to need you, and they can't tell you why.</p>
        <p className="text-base leading-relaxed text-stone-300">
          Watch, guess, try something, get it wrong, get to know them. A simulated baby's whole first year in about ten weeks of yours, a few minutes at a time.
        </p>
        <button type="button" onClick={onStart} className="w-full min-h-14 px-6 rounded-full bg-lamp hover:bg-lamp-deep text-ink font-story text-xl font-bold">Meet your baby</button>
        {onJoin && <button type="button" onClick={onJoin} className="w-full min-h-12 px-6 rounded-full bg-stone-800 hover:bg-stone-700 text-lg font-semibold">I have a code</button>}
        <a href="./quiet.html" className="w-full min-h-14 px-6 py-2.5 rounded-3xl bg-stone-800 hover:bg-stone-700 flex flex-col justify-center text-center">
          <span className="text-lg font-semibold">Just sit for a while</span>
          <span className="text-base leading-snug text-stone-300">A slow train, the sea, some rain. Nothing to look after.</span>
        </a>
        {children}
        <p className="text-sm leading-relaxed text-stone-300">
          Free and private. Your baby is saved on this device{onJoin && ', and leaves it only if you share them with a second phone'}. Parenthood is an educational simulation, not medical advice or a substitute for professional guidance.{' '}
          <a href="./privacy.html" target="_blank" rel="noopener" className="underline text-stone-100">Privacy &amp; support</a>
        </p>
      </div>
    </div>
  );
};
