/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { Baby, UnitSystem } from '../types';
import { Nursery } from '../scene/Nursery';
import { appearanceOf } from '../scene/appearance';
import { formatWeight } from '../utils/units';
import { soundFx } from '../utils/audio';
import { FullScene } from './FullScene';
import { primaryButton } from './ui';

const CALM = { rooting: false, lipSmacking: false, kneesUp: false, heavyNappy: false, rubbingEyes: false, snuffly: false };

/** The first minute: dark, a heartbeat, and then a face. */
export const Arrival: React.FC<{ baby: Baby; parent: string; units: UnitSystem; onDone: () => void }> = ({ baby, parent, units, onDone }) => {
  const [step, setStep] = useState(0);
  const [now] = useState(() => new Date());
  const night = now.getHours() < 6 || now.getHours() >= 21;
  useEffect(() => {
    if (step === 0) soundFx.playHeartbeat(4);
    if (step === 1) soundFx.playSigh();
    if (step === 2) soundFx.playBabyCoo();
  }, [step]);

  const lines = [
    { big: `It's ${now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.`, small: night ? 'Everybody else is asleep.' : 'Outside, people are carrying on as if it were an ordinary day.', button: 'Go on' },
    { big: 'Then somebody hands you a blanket.', small: "There's a person in it.", button: 'Look' },
    { big: `This is ${baby.name}.`, small: `${formatWeight(baby.currentWeightGrams, units)}. Knows your voice, ${parent}, and nothing else at all yet.`, button: `Hello, ${baby.name}` },
  ];
  const line = lines[step];

  return (
    <FullScene label={`${baby.name} arrives`} onEscape={onDone}>
      <div className="relative h-full flex flex-col">
        <div className="relative flex-1 min-h-0 overflow-hidden" aria-hidden="true">
          <Nursery className="absolute inset-0 w-full h-full" look={appearanceOf(baby)} mood={step < 2 ? 'sleeping_light' : 'quiet_alert'} stage="newborn" cues={CALM} hour={night ? 23 : 12} moment="cuddle" centred />
          <div className="dawn absolute inset-0 bg-stone-950" style={{ opacity: [1, 0.55, 0][step] }} />
        </div>
        <div className="shrink-0 w-full max-w-xl mx-auto px-6 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <div key={step} className="story-in min-h-32" role="status">
            <p className="font-story text-3xl sm:text-4xl font-bold leading-tight [overflow-wrap:anywhere]">{line.big}</p>
            <p className="mt-2 text-lg leading-snug text-stone-200 [overflow-wrap:anywhere]">{line.small}</p>
          </div>
          <button type="button" data-autofocus onClick={() => (step < 2 ? setStep(step + 1) : onDone())} className={`${primaryButton} mt-5 [overflow-wrap:anywhere]`}>{line.button}</button>
        </div>
      </div>
    </FullScene>
  );
};
