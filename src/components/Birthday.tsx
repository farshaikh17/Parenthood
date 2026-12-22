/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Baby } from '../types';
import { appearanceOf } from '../scene/appearance';
import { BabyFigure, ToddlerFigure } from '../scene/BabyFigure';
import { soundFx } from '../utils/audio';
import { FullScene } from './FullScene';
import { Letter } from './Letter';
import { primaryButton } from './ui';

/** The end of the first year: a candle, and then a letter. */
export const Birthday: React.FC<{ baby: Baby; letter: string[]; from: string; onDone: () => void }> = ({ baby, letter, from, onDone }) => {
  const [step, setStep] = useState(0);
  if (step === 2) return <Letter to={baby.name} lines={letter} from={from} action={`Back to ${baby.name}`} onClose={onDone} />;
  const lit = step === 0;
  return (
    <FullScene label={`${baby.name}'s first birthday`} onEscape={onDone}>
      <div className="h-full flex flex-col">
        <div className="relative flex-1 min-h-0 overflow-hidden" aria-hidden="true">
          <svg className="absolute inset-0 w-full h-full" viewBox="-200 -220 400 430" preserveAspectRatio="xMidYMid meet" style={{ overflow: 'visible' }}>
            <rect x="-1500" y="-1500" width="3000" height="3000" fill={lit ? '#3b3674' : '#e79bab'} style={{ transition: 'fill 1.2s' }} />
            {lit && <circle r="210" cy="70" fill="#ffd98a" opacity=".22" />}
            <path d="M-420,-176 Q0,-96 420,-176" stroke="#fff6e6" strokeWidth="3" fill="none" />
            {Array.from({ length: 13 }, (_, i) => { const x = -360 + i * 60, y = -176 + 80 * (1 - (x / 420) ** 2) * 0.5 - 2; return <path key={i} d={`M${x - 14},${y} h28 l-14,26Z`} fill={['#f7c255', '#ee8fa5', '#7db7e8', '#84c597'][i % 4]} />; })}
            {baby.sibling && <g transform="translate(-138 178) scale(1.35)"><ToddlerFigure look={baby.sibling.look} waving={!lit} /></g>}
            <g transform={`translate(${baby.sibling ? 34 : 0} 10) scale(1.35)`}><BabyFigure look={appearanceOf(baby)} mood={lit ? 'quiet_alert' : 'playful'} stage="mover" pose="sit" /><g transform="translate(0 -96) rotate(8)"><path d="M-22,6 L2,-46 L24,6Z" fill="#7db7e8" /><path d="M-15,-9 L17,-9 M-8,-24 L10,-24" stroke="#fff6e6" strokeWidth="5" /><circle cx="2" cy="-48" r="7" fill="#f7c255" /></g></g>
            <g transform="translate(0 178)">
              <rect x="-1500" y="-6" width="3000" height="900" fill="#c98a5a" /><ellipse cy="-4" rx="92" ry="13" fill="#fffdf6" />
              <rect x="-66" y="-66" width="132" height="62" rx="11" fill="#fff1d8" /><path d="M-66,-50 q16.500,22 33,0 q16.500,22 33,0 q16.500,22 33,0 q16.500,22 33,0 v-8 q0,-12 -12,-12 h-108 q-12,0 -12,12Z" fill="#8d3042" />
              <rect x="-5" y="-106" width="10" height="40" rx="4" fill="#7db7e8" />
              {lit ? <g className="flame" style={{ transformOrigin: '0px -108px' }}><path d="M0,-140 q15,18 0,32 q-15,-14 0,-32Z" fill="#ffd34e" /><path d="M0,-126 q7,9 0,16 q-7,-7 0,-16Z" fill="#fff6e6" /></g> : <path className="smoke" d="M0,-110 q-9,-10 0,-20 t0,-20" stroke="#fff6e6" strokeWidth="4" fill="none" strokeLinecap="round" />}
            </g>
          </svg>
        </div>
        <div className="shrink-0 w-full max-w-xl mx-auto px-6 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <div key={step} className="story-in min-h-28" role="status">
            <p className="font-story text-3xl font-bold leading-tight [overflow-wrap:anywhere]">{lit ? `${baby.name} is one.` : 'You blew it out for them.'}</p>
            <p className="mt-2 text-lg leading-snug text-stone-200 [overflow-wrap:anywhere]">{lit ? 'A whole year. Everyone sings, badly. The candle is the only light in the room.' : `${baby.name} would like the fire back, please. And then there is cake, and all is forgiven.`}</p>
          </div>
          <button type="button" data-autofocus onClick={() => { if (lit) soundFx.playFanfare(); setStep(step + 1); }} className={`${primaryButton} mt-4`}>{lit ? 'Blow' : 'There is something else'}</button>
        </div>
      </div>
    </FullScene>
  );
};
