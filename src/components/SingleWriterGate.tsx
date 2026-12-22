/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { RESTORE_KEY } from '../backup/backup';

// Every release must use the same lock name so an installed app and a regular tab
// sharing browser storage cannot load independent writable snapshots.
const LOCK_NAME = 'parenthood-local-journey-writer';
type Status = 'opening' | 'waiting' | 'ready' | 'unsupported' | 'storage' | 'unavailable';

export function SingleWriterGate({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('opening');

  useEffect(() => {
    let locks: LockManager | undefined;
    try { locks = navigator.locks; } catch { /* unavailable in restricted contexts */ }
    if (!locks || typeof locks.request !== 'function') {
      setStatus('unsupported');
      return;
    }
    const manager = locks;
    let mounted = true;
    let cancelPending: AbortController | undefined;
    let release: (() => void) | undefined;
    let openedAt = 0;

    function stop() {
      cancelPending?.abort();
      cancelPending = undefined;
      release?.();
      release = undefined;
    }

    function open() {
      const pending = new AbortController();
      cancelPending = pending;
      setStatus('waiting');
      const asked = Date.now();
      // A pending request queues behind the open tab, without stealing its lock.
      void manager.request(LOCK_NAME, { mode: 'exclusive', signal: pending.signal }, async lock => {
        if (!lock || !mounted || pending.signal.aborted) return;
        try {
          // Never mount a writable app when the browser cannot persist it. Test a
          // fresh key after acquiring the lock, leaving all existing saves untouched.
          const probe = `${LOCK_NAME}-probe-${Date.now()}-${Math.random().toString(36).slice(2)}`;
          localStorage.setItem(probe, '1');
          localStorage.removeItem(probe);
        } catch {
          setStatus('storage');
          return;
        }
        // The tab that just closed saved on its way out, and that can reach this one after the lock does
        if (Date.now() - asked > 500) await new Promise(resolve => setTimeout(resolve, 300));
        if (!mounted || pending.signal.aborted) return;
        await new Promise<void>(resolve => {
          release = resolve;
          openedAt = Date.now();
          setStatus('ready');
        });
      }).catch(() => {
        if (mounted && !pending.signal.aborted) setStatus('unavailable');
      });
    }

    function pageHidden(event: PageTransitionEvent) {
      if (event.persisted) {
        // Back/forward cache can restore a stale React tree. Drop the writable app
        // before releasing its lock, then mount fresh only after reacquiring.
        flushSync(() => setStatus('opening'));
      }
      stop();
    }

    function pageShown(event: PageTransitionEvent) {
      if (event.persisted) open();
    }

    // Only this tab may write now, so a save from elsewhere is the closing tab's last one, arriving late: open that instead
    function lateSave(event: StorageEvent) {
      if (event.key !== RESTORE_KEY || !release || Date.now() - openedAt > 3000) return;
      flushSync(() => setStatus('opening'));
      setStatus('ready');
    }

    open();
    window.addEventListener('storage', lateSave);
    window.addEventListener('pagehide', pageHidden);
    window.addEventListener('pageshow', pageShown);
    return () => {
      mounted = false;
      window.removeEventListener('storage', lateSave);
      window.removeEventListener('pagehide', pageHidden);
      window.removeEventListener('pageshow', pageShown);
      stop();
    };
  }, []);

  if (status === 'ready') return children;
  const content = {
    opening: ['Opening Parenthood', 'Checking that your saved journey can be opened safely.'],
    waiting: ['Parenthood is open in another tab', 'Close the other Parenthood tab or app window. This tab will then open your latest saved journey automatically.'],
    unsupported: ['This browser cannot protect your saved journey', 'Open Parenthood in a browser that supports Web Locks. Your existing save has not been changed.'],
    storage: ['Parenthood cannot save in this browser', 'Allow site storage or free up space, then reload. Your existing save has not been changed.'],
    unavailable: ['Parenthood could not open safely', 'Reload to try again. Your existing save has not been changed.'],
  } as const;
  const [title, detail] = content[status];
  return (
    <main className="min-h-screen grid place-items-center bg-stone-950 p-6 text-stone-100">
      <div className="max-w-md rounded-2xl border border-stone-700 bg-stone-900 p-6" role="status" aria-live="polite">
        <h1 className="text-xl font-bold">{title}</h1>
        <p className="mt-3 text-sm leading-relaxed text-stone-300">{detail}</p>
      </div>
    </main>
  );
}
