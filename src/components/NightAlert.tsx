/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { BabyMood } from '../types';
import { isCrying } from '../simulation/sleep';
import { soundFx } from '../utils/audio';

interface NightAlertProps {
  babyName: string;
  atMs: number;
  /** What the baby is really doing, right now. */
  mood: BabyMood;
  cryIntensity: 'gentle' | 'moderate' | 'loud' | 'piercing';
  soundEnabled: boolean;
  onGoToBaby: () => void;
}

/**
 * THE BABY-MONITOR MOMENT. Dark screen, the time, what you can hear, and no explanation.
 * The needs are not revealed here; the user goes to the baby and works it out.
 */
export const NightAlert: React.FC<NightAlertProps> = ({ babyName, atMs, mood, cryIntensity, soundEnabled, onGoToBaby }) => {
  const [seconds, setSeconds] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const goToBaby = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const previous = document.activeElement;
    element.showModal();
    goToBaby.current?.focus({ preventScroll: true });
    return () => {
      element.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const id = setInterval(() => setSeconds(s => s + 1), 1000);
    return () => clearInterval(id);
  }, []);
  const sounds = isCrying(mood) ? 'crying' : mood === 'fussy' ? 'grizzling' : 'awake';
  useEffect(() => {
    if (!soundEnabled) return;
    if (sounds !== 'crying') {
      const murmur = () => (sounds === 'grizzling' ? soundFx.playGrizzle() : soundFx.playBabyCoo());
      murmur();
      const id = setInterval(murmur, 7000);
      return () => { clearInterval(id); soundFx.hush(); };
    }
    const intensity = cryIntensity === 'piercing' ? 1 : cryIntensity === 'loud' ? 0.85 : cryIntensity === 'moderate' ? 0.65 : 0.45;
    soundFx.playCry(intensity, 4);
    // The cry grows louder the longer it goes unanswered (tracked here, not via render state, to avoid a stale value)
    const startedAt = Date.now();
    const id = setInterval(() => soundFx.playCry(Math.min(1, intensity + (Date.now() - startedAt) / 120_000), 4), 5000);
    return () => { clearInterval(id); soundFx.hush(); };
  }, [soundEnabled, cryIntensity, sounds]);

  const time = new Date(atMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return (
    <dialog
      ref={dialog}
      aria-labelledby="night-alert-title"
      aria-describedby="night-alert-description"
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-y-auto border-0 bg-stone-950 p-0 text-stone-200"
      onCancel={(event) => { event.preventDefault(); onGoToBaby(); }}
    >
      <div className="flex min-h-full flex-col items-center justify-center px-6 py-8 text-center select-none">
        <h2 id="night-alert-title" className="sr-only">Night alert</h2>
        {/* The baby monitor on the bedside table: more lights, more noise */}
        <div aria-hidden="true" className="flex items-end gap-2 h-16">
          {[0, 1, 2, 3, 4, 5, 6].slice(0, sounds === 'crying' ? 7 : sounds === 'grizzling' ? 5 : 3).map(i => <span key={i} className={`monitor-bar w-3 rounded-full ${i > 4 ? 'bg-rose-400' : 'bg-lamp'}`} style={{ height: `${22 + i * 6}px`, animationDelay: `${-i * 0.13}s` }} />)}
        </div>
        <p className="mt-10 font-story text-7xl font-bold leading-none text-stone-50">{time}</p>
        <p id="night-alert-description" className="mt-6 max-w-full font-story text-2xl text-lamp [overflow-wrap:anywhere]">{babyName} is {sounds === 'awake' ? 'awake, and quite calm about it' : sounds}.</p>
        <p className="mt-1 text-base text-stone-300 tabular-nums">{seconds < 60 ? `${seconds} seconds` : `${Math.floor(seconds / 60)} min ${seconds % 60} s`} since you heard them</p>
        <button ref={goToBaby} type="button" onClick={onGoToBaby} className="mt-12 min-h-14 max-w-full px-9 py-3 rounded-full bg-lamp hover:bg-lamp-deep text-ink font-story text-xl font-bold [overflow-wrap:anywhere]">Go to {babyName}</button>
        <p className="mt-8 max-w-xs text-sm text-stone-300">You can turn night alerts off in Settings.</p>
      </div>
    </dialog>
  );
};
