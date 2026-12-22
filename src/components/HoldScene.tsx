/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { seasonAt, weatherAt } from '../scene/outside';
import { roomOf } from '../scene/roomStyle';
import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Music } from 'lucide-react';
import { Baby, BabyMood, BabyState } from '../types';
import { getDevelopmentalAgeDays } from '../simulation/clock';
import { getDevelopmentalStage } from '../simulation/engine';
import { appearanceOf } from '../scene/appearance';
import { readCues } from '../scene/cues';
import { isAsleep, Nursery } from '../scene/Nursery';
import { stillness, sway } from '../scene/rocking';
import { soundFx } from '../utils/audio';
import { FullScene } from './FullScene';
import { primaryButton } from './ui';

interface Props {
  baby: Baby;
  babyState: BabyState;
  simTime: number;
  carer: number;
  /** What came of it, once the cuddle has counted. */
  result: string | null;
  /** The baby has been held and rocked for long enough to matter. Called once. */
  onSettled: () => void;
  onPutDown: () => void;
  onCot: () => void;
}

const calmer = (mood: BabyMood, calm: number): BabyMood =>
  calm < 0.5 ? mood : mood === 'inconsolable' ? 'active_crying' : mood === 'active_crying' ? 'fussy' : mood;

/** The baby in your arms. Drag to rock, for as long as you like. */
export const HoldScene: React.FC<Props> = ({ baby, babyState, simTime, carer, result, onSettled, onPutDown, onCot }) => {
  const area = useRef<HTMLDivElement>(null);
  const rocking = useRef(stillness());
  const drag = useRef<{ x: number; from: number } | null>(null);
  const [calm, setCalm] = useState(0);
  const [tooFast, setTooFast] = useState(false);
  const [byItself, setByItself] = useState(false);
  const [settled, setSettled] = useState(false);
  const song = useSyncExternalStore(soundFx.subscribe, soundFx.playing);
  const asleep = isAsleep(babyState.mood) || babyState.isSleeping;
  const upset = !asleep && ['fussy', 'active_crying', 'inconsolable'].includes(babyState.mood);
  const settle = useRef(onSettled);
  settle.current = onSettled;

  const move = (lean: number) => {
    const next = sway(rocking.current, lean, performance.now());
    if (next === rocking.current) return;
    if (next.calm !== rocking.current.calm) {
      setCalm(next.calm);
      navigator.vibrate?.(8);
    }
    rocking.current = next;
    setTooFast(next.tooFast);
    area.current?.style.setProperty('--sway', next.lean.toFixed(3));
  };

  useEffect(() => {
    if (!byItself) return;
    const from = performance.now();
    const id = window.setInterval(() => move(Math.sin(((performance.now() - from) / 2400) * Math.PI * 2) * 0.8), 40);
    return () => window.clearInterval(id);
  }, [byItself]);

  useEffect(() => {
    if (calm < 1 || settled) return;
    setSettled(true);
    settle.current();
  }, [calm, settled]);

  // A crying baby is louder up close, and quietens as you rock
  const crying = !asleep && calm < 0.75 && (babyState.mood === 'active_crying' || babyState.mood === 'inconsolable');
  useEffect(() => {
    if (!crying) { soundFx.playHeartbeat(2); return; }
    const cry = () => soundFx.playCry(0.65 - rocking.current.calm * 0.4, 3);
    cry();
    const id = window.setInterval(cry, 4600);
    return () => { window.clearInterval(id); soundFx.hush(); };
  }, [crying]);

  const text = tooFast ? 'Slower. Small and smooth, like breathing.'
    : settled ? result ?? `You have ${baby.name}. There's nowhere else to be.`
    : calm > 0.6 ? `${baby.name} is getting heavier in your arms.`
    : calm > 0 ? 'That\'s it. Side to side.'
    : upset ? `${baby.name} is upset. Drag slowly from side to side to rock.` : 'Drag slowly from side to side to rock.';

  return (
    <FullScene label={`Holding ${baby.name}`} onEscape={onPutDown}>
      <div className="h-full flex flex-col">
        <div
          ref={area}
          aria-hidden="true"
          className="relative flex-1 min-h-0 overflow-hidden cursor-grab active:cursor-grabbing touch-none select-none"
          onPointerDown={e => { setByItself(false); e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, from: rocking.current.lean }; }}
          onPointerMove={e => { if (drag.current) move(drag.current.from + (e.clientX - drag.current.x) / Math.min(150, e.currentTarget.clientWidth * 0.3)); }}
          onPointerUp={() => { drag.current = null; }}
          onPointerCancel={() => { drag.current = null; }}
        >
          <Nursery
            season={seasonAt(simTime)} room={roomOf(baby)} weather={weatherAt(simTime)}
            className="absolute inset-0 w-full h-full pointer-events-none" look={appearanceOf(baby)} mood={settled ? babyState.mood : calmer(babyState.mood, calm)}
            stage={getDevelopmentalStage(getDevelopmentalAgeDays(baby))} cues={readCues(babyState, simTime)} hour={21} moment="cuddle" carer={carer} handRocked centred
          />
        </div>
        <div className="shrink-0 w-full max-w-xl mx-auto px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="h-1.5 rounded-full bg-stone-800 overflow-hidden" role="progressbar" aria-label="How settled" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(calm * 100)}>
            <div className="h-full bg-lamp rounded-full transition-[width] duration-500" style={{ width: `${calm * 100}%` }} />
          </div>
          <p role="status" className={`mt-3 min-h-14 font-story text-xl leading-snug [overflow-wrap:anywhere] ${tooFast ? 'text-rose-200' : ''}`}>{text}</p>
          <div className="mt-2 grid grid-cols-2 gap-2.5">
            <button type="button" aria-pressed={byItself} onClick={() => setByItself(v => !v)} className={`min-h-12 rounded-full font-semibold ${byItself ? 'bg-lamp text-ink' : 'bg-stone-800 hover:bg-stone-700'}`}>{byItself ? 'Stop rocking' : 'Rock for me'}</button>
            <button type="button" aria-pressed={song !== null} onClick={() => (song ? soundFx.stopLullaby() : soundFx.startLullaby())} className={`min-h-12 rounded-full font-semibold flex items-center justify-center gap-2 ${song ? 'bg-lamp text-ink' : 'bg-stone-800 hover:bg-stone-700'}`}><Music className="w-5 h-5" />Lullaby</button>
            <button type="button" onClick={onCot} className="min-h-12 rounded-full bg-stone-800 hover:bg-stone-700 font-semibold">Lay in the cot</button>
            <button type="button" data-autofocus onClick={onPutDown} className={primaryButton}>Put down</button>
          </div>
        </div>
      </div>
    </FullScene>
  );
};
