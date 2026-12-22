/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { Baby, BabyState } from '../types';
import { Place, PLACES, Sight } from '../content/outings';
import { getDevelopmentalAgeDays } from '../simulation/clock';
import { getDevelopmentalStage } from '../simulation/engine';
import { lifeOf } from '../simulation/life';
import { appearanceOf } from '../scene/appearance';
import { BabyFigure } from '../scene/BabyFigure';
import { SightArt } from '../scene/SightArt';
import type { Weather } from '../scene/outside';
import { soundFx } from '../utils/audio';
import { FullScene } from './FullScene';
import { primaryButton } from './ui';

const SCENERY: Record<Place['id'], (dark: boolean) => { back: React.ReactNode; ground: string; path: string }> = {
  block: d => ({ ground: d ? '#3a3560' : '#9aa7b5', path: d ? '#4a4474' : '#c9cfd6', back: Array.from({ length: 14 }, (_, i) => { const c = (d ? ['#5a4468', '#4a4a78', '#62506a'] : ['#d98d70', '#e7c08f', '#b9808a'])[i % 3]; return <g key={i} transform={`translate(${i * 130 - 200} 330)`}><rect y="-150" width="126" height="150" fill={c} /><path d="M-4,-150 L63,-196 L130,-150Z" fill={d ? '#2c2850' : '#7c5a62'} /><rect x="16" y="-124" width="28" height="36" rx="2" fill={d && i % 4 !== 1 ? '#3a3560' : '#ffe3a3'} /><rect x="80" y="-124" width="28" height="36" rx="2" fill={d ? '#3a3560' : '#e6f3fa'} /><rect x="46" y="-62" width="34" height="62" rx="3" fill={(d ? ['#6f86b5', '#8a5a6a'] : ['#4a7fbd', '#3f8a7a'])[i % 2]} /></g>; }) }),
  park: d => ({ ground: d ? '#2f5a52' : '#8cc47c', path: d ? '#5a5476' : '#ecd9ae', back: Array.from({ length: 16 }, (_, i) => <g key={i} transform={`translate(${i * 118 - 200} ${330 - (i % 3) * 12}) scale(${1.1 + (i % 3) * 0.28})`} opacity={d ? 0.55 : 1}><SightArt id="tree" /></g>) }),
  town: d => ({ ground: d ? '#3f3a5e' : '#a9a3b5', path: d ? '#514a70' : '#d8d2dd', back: Array.from({ length: 13 }, (_, i) => { const c = (d ? ['#4f4880', '#5a4468', '#3f5570'] : ['#f0d3a0', '#a9d0cc', '#e3a99b'])[i % 3]; return <g key={i} transform={`translate(${i * 140 - 200} 330)`}><rect y={-200 - (i % 2) * 34} width="136" height={200 + (i % 2) * 34} fill={c} />{[-176, -138].map(y => <g key={y}>{[16, 56, 96].map(x => <rect key={x} x={x} y={y} width="22" height="26" fill={d ? '#ffd27a' : '#eef6fa'} opacity={d && (x + i) % 3 ? 0.25 : 1} />)}</g>)}<rect x="10" y="-72" width="116" height="72" fill={d ? '#ffdf9a' : '#dff0f6'} /><path d="M4,-92 h128 v20 h-128Z" fill={['#d9634b', '#4a7fbd', '#3f8a7a'][i % 3]} /><path d="M20,-92 v20 M52,-92 v20 M84,-92 v20 M116,-92 v20" stroke="#fff6e6" strokeWidth="9" /></g>; }) }),
  sea: d => ({ ground: d ? '#7a6a80' : '#f3dcab', path: d ? '#8a7a8e' : '#e8c98d', back: <><rect x="-1200" y="236" width="4200" height="110" fill={d ? '#2d3f7a' : '#5ea9d6'} />{Array.from({ length: 30 }, (_, i) => <path key={i} d={`M${i * 74 - 240},${258 + (i % 4) * 18} q14,-8 28,0 t28,0`} stroke={d ? '#5468a8' : '#cdebfb'} strokeWidth="4" fill="none" strokeLinecap="round" />)}</> }),
};

interface Props { baby: Baby; babyState: BabyState; place: Place; hour: number; weather: Weather; /** Null when they turned round at the door. */
  onDone: (seen: string[] | null) => void }

/** A walk, one thing at a time. You point; the baby mostly looks at you. */
export const OutingScene: React.FC<Props> = ({ baby, babyState, place, hour, weather, onDone }) => {
  const dark = hour < 6 || hour >= 20;
  const [sights] = useState<Sight[]>(() => {
    const known = lifeOf(baby).seen;
    // New things are a little more likely to turn up than old friends
    return place.sights.filter(s => (s.id !== 'fox' && s.id !== 'window') || dark)
      .map(s => ({ s, o: Math.random() + (known.includes(s.id) ? 0.5 : 0) })).sort((a, b) => a.o - b.o).slice(0, babyState.hunger > 72 ? 2 : 4).map(x => x.s);
  });
  const [at, setAt] = useState(0);
  const [seen, setSeen] = useState<string[]>([]);
  const sight = sights[at] as Sight | undefined;
  const noticed = Boolean(sight && seen.includes(sight.id));
  const { back, ground, path } = SCENERY[place.id](dark);
  const wet = weather === 'rain';
  useEffect(() => { soundFx.setAmbience(wet ? 'rain' : dark ? 'night' : 'day'); return () => soundFx.setAmbience('none'); }, [wet, dark]);
  const home = () => onDone(at === 0 && !seen.length ? null : seen);
  const look = () => {
    if (!sight || noticed) return;
    setSeen(s => [...s, sight.id]);
    navigator.vibrate?.(10);
    if (seen.length % 2) soundFx.playGiggle(); else soundFx.playBabyCoo();
  };
  const upset = babyState.hunger > 72 && at >= 1;
  const text = !sight ? (seen.length ? `That's far enough. ${baby.name} is full of it all.` : 'A quiet one. You walked, and nothing was asked of you.')
    : noticed ? sight.line
      : at === 0 ? `${place.label}${wet ? ', in the rain. You went anyway' : dark ? ', in the dark. Just the two of you' : ''}.` : upset ? `${baby.name} is getting hungry. Not long now.` : 'And on you go.';

  return (
    <FullScene label={place.label} onEscape={home}>
      <div className="h-full flex flex-col">
        <div className="relative flex-1 min-h-0 overflow-hidden">
          <svg className="absolute inset-0 w-full h-full" viewBox="0 0 400 560" preserveAspectRatio="xMidYMax meet" style={{ overflow: 'visible', ['--gaze-x' as string]: noticed ? '0px' : '4px', ['--gaze-y' as string]: '-3px' }} role="group" aria-label={`${baby.name} in the pram`}>
            <defs><linearGradient id="out-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={dark ? '#171a45' : wet ? '#8fa3b8' : '#7cc3ee'} /><stop offset="1" stopColor={dark ? '#3d3a78' : wet ? '#c5d0da' : '#e6f5fb'} /></linearGradient><pattern id="out-rain" width="40" height="60" patternUnits="userSpaceOnUse"><path d="M14,4 l-7,20 M34,32 l-7,20" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity=".55" /></pattern></defs>
            <rect x="-1400" y="-900" width="3200" height="1240" fill="url(#out-sky)" />
            {dark && !wet && <g fill="#fff3c4">{Array.from({ length: 26 }, (_, i) => <circle key={i} cx={(i * 97) % 900 - 250} cy={(i * 53) % 190 - 60} r={1 + (i % 3) * 0.6} />)}</g>}
            <g className="walk-by" style={{ transform: `translateX(${-at * 90}px)` }} aria-hidden="true">{back}</g>
            <rect x="-1400" y="328" width="3200" height="900" fill={ground} /><path d="M-1400,392 H1800 V440 H-1400Z" fill={path} /><rect x="-1400" y="440" width="3200" height="700" fill={path} opacity=".55" />
            {sight && (
              <g key={sight.id} className="sight-in">
                <g role="button" tabIndex={0} aria-label={`Point at: ${sight.label.toLowerCase()}`} aria-disabled={noticed} className="room-spot" transform="translate(318 356) scale(1.2)" onClick={look} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); look(); } }}>
                  <rect x="-66" y="-134" width="132" height="142" rx="16" />
                </g>
                <g transform="translate(318 356) scale(1.2)" aria-hidden="true" style={{ pointerEvents: 'none' }}><g className={noticed ? 'hop' : undefined}><SightArt id={sight.id} /></g></g>
              </g>
            )}
            <g transform={sight ? 'translate(-50 0)' : undefined} aria-hidden="true"><g className={sight ? 'stroll' : undefined}>
              <path d="M74,412 A106,122 0 0 1 286,412 Z" fill="#3e70ac" /><path d="M92,412 A88,104 0 0 1 268,412 Z" fill="#2f5a92" />
              <g transform="translate(180 404) scale(.86)"><BabyFigure look={appearanceOf(baby)} mood={babyState.isSleeping ? 'sleeping_light' : upset ? 'fussy' : noticed ? 'playful' : 'quiet_alert'} stage={getDevelopmentalStage(getDevelopmentalAgeDays(baby))} bundled /></g>
              <path d="M70,424 h220 q-6,92 -74,96 h-72 q-68,-4 -74,-96Z" fill="#4a7fbd" /><path d="M66,420 h228" stroke="#7db7e8" strokeWidth="13" strokeLinecap="round" />
              {[118, 242].map(x => <g key={x}><circle cx={x} cy="534" r="22" fill="#2a1f24" /><circle cx={x} cy="534" r="9" fill="#cfc5dd" /></g>)}
            </g></g>
            {wet && <rect className="room-rain" x="-1400" y="-900" width="3200" height="2200" fill="url(#out-rain)" aria-hidden="true" style={{ pointerEvents: 'none' }} />}
          </svg>
        </div>
        <div className="shrink-0 w-full max-w-xl mx-auto px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <p role="status" className="min-h-[5.25rem] font-story text-xl leading-snug [overflow-wrap:anywhere]">{text}</p>
          <div className="mt-2 grid grid-cols-[2fr_3fr] gap-2.5">
            {sight ? <>
              <button type="button" onClick={home} className="min-h-14 rounded-full bg-stone-800 hover:bg-stone-700 font-semibold">Go home</button>
              {noticed ? <button key="walk" type="button" data-autofocus onClick={() => setAt(at + 1)} className={primaryButton}>Keep walking</button>
                : <button key="look" type="button" data-autofocus onClick={look} className={primaryButton}>Look!</button>}
            </> : <button type="button" autoFocus onClick={home} className={`${primaryButton} col-span-2`}>Home</button>}
          </div>
        </div>
      </div>
    </FullScene>
  );
};
export const placesFor = (ageDays: number) => PLACES.filter(p => ageDays >= p.from);
