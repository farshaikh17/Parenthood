/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { Moon } from 'lucide-react';
import { soundFx } from '../utils/audio';

interface NightAlertProps {
  babyName: string;
  atMs: number;
  cryIntensity: 'gentle' | 'moderate' | 'loud' | 'piercing';
  soundEnabled: boolean;
  onGoToBaby: () => void;
}

/**
 * THE BABY-MONITOR MOMENT. Dark screen, the time, crying — and no explanation.
 * The needs are not revealed here; the user goes to the baby and works it out.
 */
export const NightAlert: React.FC<NightAlertProps> = ({ babyName, atMs, cryIntensity, soundEnabled, onGoToBaby }) => {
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
  useEffect(() => {
    if (!soundEnabled) return;
    const intensity = cryIntensity === 'piercing' ? 1 : cryIntensity === 'loud' ? 0.85 : cryIntensity === 'moderate' ? 0.65 : 0.45;
    soundFx.playCry(intensity, 4);
    // The cry grows louder the longer it goes unanswered (tracked here, not via render state, to avoid a stale value)
    const startedAt = Date.now();
    const id = setInterval(() => soundFx.playCry(Math.min(1, intensity + (Date.now() - startedAt) / 120_000), 4), 5000);
    return () => clearInterval(id);
  }, [soundEnabled, cryIntensity]);

  const time = new Date(atMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return (
    <dialog
      ref={dialog}
      aria-labelledby="night-alert-title"
      aria-describedby="night-alert-description"
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-y-auto border-0 bg-black p-0 text-stone-200"
      onCancel={(event) => { event.preventDefault(); onGoToBaby(); }}
    >
      <div className="flex min-h-full flex-col items-center justify-center p-6 text-center select-none sm:p-8">
        <h2 id="night-alert-title" className="sr-only">Night alert</h2>
        <Moon aria-hidden="true" className="mb-6 h-8 w-8 shrink-0 text-indigo-300/70" />
        <div className="text-5xl font-semibold tracking-tight text-stone-100">{time}</div>
        <p id="night-alert-description" className="mt-6 max-w-full text-lg text-stone-300 [overflow-wrap:anywhere]">{babyName} is crying.</p>
        <div className="mt-2 text-xs text-stone-400">{seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`} so far</div>
        <button
          ref={goToBaby}
          type="button"
          onClick={onGoToBaby}
          className="mt-8 max-w-full rounded-2xl border border-stone-700 bg-stone-800 px-6 py-3 text-sm font-medium text-stone-100 [overflow-wrap:anywhere] hover:bg-stone-700 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-300 sm:mt-12"
        >
          Go to {babyName}
        </button>
        <p className="mt-6 max-w-xs text-xs text-stone-400 sm:mt-8">This is the simulation's night. Nothing here is medical advice.</p>
      </div>
    </dialog>
  );
};
