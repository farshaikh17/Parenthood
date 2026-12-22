/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { quietButton } from '../components/ui';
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
  const buttonClass = quietButton;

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
    <section aria-labelledby={id} className="py-5 space-y-3">
      <h2 id={id} className="text-lg font-bold">Backup</h2>
      <p className="text-base leading-relaxed text-stone-300">
        {onExport
          ? 'Save a file to move your simulation to another browser or device. Keep it private: it includes your names and journal notes. The file isn\'t uploaded.'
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
        <div className="p-4 space-y-3 rounded-xl bg-lamp text-base text-ink">
          <p>Restore the simulation for <strong>{pending.baby?.name}</strong>? This replaces any simulation saved in this browser. It cannot be undone.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={buttonClass} onClick={restore}>Restore and replace</button>
            <button type="button" className={buttonClass} onClick={() => { setPending(null); setError(''); }}>Cancel restore</button>
          </div>
        </div>
      )}
      {error && <p role="alert" className="text-base text-rose-300">{error}</p>}
      {status && <p role="status" className="text-base text-teal-200">{status}</p>}
    </section>
  );
}
