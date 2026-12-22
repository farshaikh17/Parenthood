/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Choices, field, primaryButton, quietButton } from '../components/ui';
import { appearanceOf } from '../scene/appearance';
import { Nursery } from '../scene/Nursery';
import { roomOf } from '../scene/roomStyle';
import { peek } from '../share/link';
import { readCode } from '../share/secret';
import { TOGETHER_SOCKET } from '../share/store';
import { getDevelopmentalStage } from '../simulation/engine';
import { formatDevelopmentalAge, getDevelopmentalAgeDays } from '../simulation/clock';
import type { AppSavedData } from '../simulation/storage';

interface Props {
  code: string;
  /** The baby already on this phone, if there is one. */
  already?: string;
  onBackup: () => void;
  onBack: () => void;
  onJoin: (secret: string, v: number, save: AppSavedData, me: string) => void;
}
const CALM = { rooting: false, lipSmacking: false, kneesUp: false, heavyNappy: false, rubbingEyes: false, snuffly: false };

export const JoinScreen: React.FC<Props> = ({ code, already, onBackup, onBack, onJoin }) => {
  const [typed, setTyped] = useState(code);
  const [found, setFound] = useState<{ secret: string; v: number; save: AppSavedData } | null>(null);
  const [me, setMe] = useState('');
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState('');
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const look = async (text: string) => {
    const secret = readCode(text);
    setWrong('');
    if (!secret) { setWrong("That doesn't look like a code. It has five groups of four letters and numbers."); return; }
    setBusy(true);
    try {
      const got = await peek(secret, TOGETHER_SOCKET);
      if (!alive.current) return;
      if (!got) setWrong('No baby under that code. Check it, or ask for a new invitation: sharing may have been stopped.');
      else {
        setFound({ secret, ...got });
        // Whoever sent the invitation is one of them, so this is probably the other
        setMe((got.save.parents.find(p => p.id !== got.save.userProfile!.activeParentId) ?? got.save.parents[0]).id);
      }
    } catch (e) {
      if (alive.current) setWrong(e instanceof Error && e.message === 'unreadable' ? 'This phone needs the newest Parenthood first. Close it, open it again, and try the code once more.' : "Couldn't get through. Check your connection and try again.");
    }
    if (alive.current) setBusy(false);
  };
  useEffect(() => { if (code) void look(code); // An opened invitation goes straight there
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  const baby = found?.save.baby, now = new Date();
  return (
    <div className="flex-1 min-h-0 overflow-y-auto text-stone-100">
      {baby && found && (
        <div className="relative h-[38dvh] min-h-56 overflow-hidden">
          <Nursery className="absolute inset-0 w-full h-full" look={appearanceOf(baby)} mood={found.save.babyState!.mood} stage={getDevelopmentalStage(getDevelopmentalAgeDays(baby))} cues={CALM} hour={now.getHours() + now.getMinutes() / 60} room={roomOf(baby)} />
        </div>
      )}
      <div className="w-full max-w-xl mx-auto px-5 py-5 space-y-5">
        <button type="button" aria-label="Back" onClick={onBack} className="grid place-items-center w-11 h-11 -ml-2 rounded-full text-stone-300 hover:bg-stone-800"><ArrowLeft className="w-6 h-6" /></button>
        {baby && found ? (
          <>
            <div>
              <h1 className="text-3xl font-bold leading-tight [overflow-wrap:anywhere]">This is {baby.name}</h1>
              <p className="mt-1 text-base text-stone-300">{formatDevelopmentalAge(getDevelopmentalAgeDays(baby)).replace(/^./, c => c.toUpperCase())}. {baby.name} needs both of you.</p>
            </div>
            <div className="space-y-2">
              <p className="text-base font-semibold">Which one are you?</p>
              <Choices label="Which one are you?" value={me} onPick={setMe} options={found.save.parents.map(p => ({ key: p.id, label: p.name }))} />
            </div>
            {already && (
              <div className="rounded-xl bg-stone-800 p-4 space-y-3">
                <p className="text-base leading-relaxed">This phone is already looking after <strong>{already}</strong>. {already}'s book goes on the shelf, and you can't go back to looking after them unless you download a backup first.</p>
                <button type="button" onClick={onBackup} className={quietButton}>Download a backup of {already}</button>
              </div>
            )}
            {wrong && <p role="alert" className="text-base text-rose-300">{wrong}</p>}
            <button type="button" onClick={() => { try { onJoin(found.secret, found.v, found.save, me); } catch (e) { setWrong(e instanceof Error ? e.message : "This phone couldn't save the baby."); } }} className={primaryButton}>Look after {baby.name}</button>
          </>
        ) : (
          <form onSubmit={e => { e.preventDefault(); void look(typed); }} className="space-y-5">
            <div>
              <h1 className="text-3xl font-bold leading-tight">Join in</h1>
              <p className="mt-1 text-base leading-relaxed text-stone-300">The other parent can find the code in Parenthood, under Parents.</p>
            </div>
            <div>
              <label htmlFor="join-code" className="block mb-1.5 text-base font-semibold">Code</label>
              <input id="join-code" value={typed} onChange={e => { setTyped(e.target.value); setWrong(''); }} placeholder="ABCD-1234-EFGH-5678-JKMN" autoCapitalize="characters" autoCorrect="off" spellCheck={false} autoComplete="off" aria-describedby={wrong ? 'join-wrong' : undefined} aria-invalid={Boolean(wrong)} className={`${field} font-semibold tracking-wide`} />
            </div>
            {wrong && <p id="join-wrong" role="alert" className="text-base leading-relaxed text-rose-300">{wrong}</p>}
            <button type="submit" disabled={busy || !typed.trim()} className={`${primaryButton} disabled:opacity-55`}>{busy ? 'Looking...' : 'Find the baby'}</button>
          </form>
        )}
      </div>
    </div>
  );
};
