/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useId, useRef, useState } from 'react';
import type { AppSavedData } from '../simulation/storage';
import { readBackup } from './backup';

interface Props {
  onRestore: (data: AppSavedData) => void;
  onExport?: () => void;
}

export function BackupControls({ onRestore, onExport }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const [pending, setPending] = useState<AppSavedData | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const buttonClass = 'px-3 py-2 text-xs font-semibold rounded-xl border border-stone-600 bg-stone-800 hover:bg-stone-700 text-stone-100';

  const chooseFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = ''; // Retry the same selection without reopening the screen.
    if (!file) return;
    setPending(null);
    setStatus('');
    setError('');
    setBusy(true);
    try {
      setPending(await readBackup(file));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The backup could not be read.');
    } finally {
      setBusy(false);
    }
  };

  const restore = () => {
    if (!pending) return;
    setError('');
    try {
      onRestore(pending);
      setPending(null);
      setStatus('Backup restored.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Restore failed. Your current simulation was not replaced.');
    }
  };

  return (
    <section aria-labelledby={id} className="p-4 rounded-2xl border border-stone-700 bg-stone-800/30 space-y-2">
      <h2 id={id} className="text-sm font-semibold text-stone-100">Simulation backup</h2>
      <p className="text-xs text-stone-300">
        {onExport
          ? 'Save a file to move your simulation to another browser or device. Keep it private: it includes your names and journal notes. Nothing is uploaded.'
          : 'Restore a simulation from a Parenthood backup file. Nothing is uploaded.'}
      </p>
      <div className="flex flex-wrap gap-2">
        {onExport && <button type="button" className={buttonClass} onClick={() => {
          setError('');
          setStatus('');
          try {
            onExport();
            setStatus('Backup download requested. Check your Downloads for the file.');
          } catch (err) {
            setError(err instanceof Error ? err.message : 'The backup could not be downloaded.');
          }
        }}>Download backup</button>}
        <button type="button" className={buttonClass} disabled={busy} onClick={() => input.current?.click()}>
          {busy ? 'Reading backup…' : 'Choose backup file'}
        </button>
        <input ref={input} type="file" accept=".json,application/json" hidden onChange={chooseFile} aria-label="Parenthood backup file" />
      </div>
      {pending && (
        <div className="p-3 space-y-2 rounded-xl border border-amber-700 text-xs text-amber-100">
          <p>Restore the simulation for <strong>{pending.baby?.name}</strong>? This replaces any simulation saved in this browser. It cannot be undone.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={buttonClass} onClick={restore}>Restore and replace</button>
            <button type="button" className={buttonClass} onClick={() => { setPending(null); setError(''); }}>Cancel restore</button>
          </div>
        </div>
      )}
      {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
      {status && <p role="status" className="text-xs text-teal-200">{status}</p>}
    </section>
  );
}
