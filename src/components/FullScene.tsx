/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useLayoutEffect, useRef } from 'react';

/** A story moment that takes over the whole screen. Escape does whatever onEscape says. */
export const FullScene: React.FC<{ label: string; onEscape: () => void; className?: string; children: React.ReactNode }> = ({ label, onEscape, className = '', children }) => {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const opener = document.activeElement;
    element.showModal();
    element.querySelector<HTMLElement>('[data-autofocus]')?.focus({ preventScroll: true });
    return () => {
      element.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-label={label}
      onCancel={e => { e.preventDefault(); onEscape(); }}
      className={`fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden border-0 p-0 bg-stone-950 text-stone-100 ${className}`}
    >
      {children}
    </dialog>
  );
};
