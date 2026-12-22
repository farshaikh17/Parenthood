/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useId, useLayoutEffect, useRef, useState } from 'react';
import { Baby } from '../types';
import { KeepsakeArt } from '../scene/KeepsakeArt';
import { appearanceOf } from '../scene/appearance';
import { Keepsake } from '../scene/keepsakes';

/** Draws the picture, its title and the day onto a 1080 by 1350 image. Nothing leaves the device. */
async function toImage(svg: SVGSVGElement, title: string, line: string): Promise<Blob> {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  copy.setAttribute('width', '960');
  copy.setAttribute('height', '960');
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    await new Promise((ok, fail) => { img.onload = ok; img.onerror = fail; img.src = url; });
    const canvas = document.createElement('canvas');
    canvas.width = 1080; canvas.height = 1350;
    const g = canvas.getContext('2d')!;
    g.fillStyle = '#fffdf6'; g.fillRect(0, 0, 1080, 1350);
    g.drawImage(img, 60, 60, 960, 960);
    await document.fonts.load("700 72px 'Grandstander Variable'").catch(() => {});
    g.fillStyle = '#2a1a3d'; g.textAlign = 'center';
    g.font = "700 72px 'Grandstander Variable', sans-serif"; g.fillText(title, 540, 1140, 960);
    g.font = "500 44px 'Grandstander Variable', sans-serif"; g.fillText(line, 540, 1220, 960);
    g.font = "500 30px 'Grandstander Variable', sans-serif"; g.fillStyle = '#756a8c'; g.fillText('A simulated baby in Parenthood', 540, 1300, 960);
    return await new Promise<Blob>((ok, fail) => canvas.toBlob(b => (b ? ok(b) : fail(new Error('no image'))), 'image/png'));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export const KeepsakeDialog: React.FC<{ baby: Baby; keepsake?: Keepsake; heading?: string; others?: number; onClose: () => void }> = ({ baby, keepsake, heading, others = 0, onClose }) => {
  const dialog = useRef<HTMLDialogElement>(null), art = useRef<SVGSVGElement>(null), title = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const [status, setStatus] = useState('');

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const opener = document.activeElement;
    element.showModal();
    title.current?.focus();
    return () => {
      element.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);

  if (!keepsake || keepsake.day === null) return null;
  const line = `${baby.name}, day ${keepsake.day + 1}`;

  const save = async () => {
    try {
      const blob = await toImage(art.current!, keepsake.title, line);
      const file = new File([blob], `parenthood-${keepsake.id.replace(/_/g, '-')}.png`, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
        await navigator.share({ files: [file] });
        return;
      }
      const url = URL.createObjectURL(blob), link = document.createElement('a');
      link.href = url; link.download = file.name;
      document.body.append(link); link.click(); link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setStatus('Picture saved.');
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') setStatus("The picture couldn't be saved. A screenshot will work too.");
    }
  };

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={e => { e.preventDefault(); onClose(); }}
      className="m-auto w-[min(22rem,calc(100vw-2rem))] max-h-[94dvh] overflow-y-auto bg-transparent px-2 py-1 backdrop:bg-stone-950/85"
    >
      {heading && <p className="mb-4 text-center font-story text-2xl font-bold text-lamp">{heading}</p>}
      <div className="bg-[#fffdf6] text-ink p-4 pb-5 rounded-sm rotate-[-1.2deg]">
        <KeepsakeArt id={keepsake.id} look={appearanceOf(baby)} svgRef={art} className="w-full h-auto block" />
        <h2 id={titleId} ref={title} tabIndex={-1} className="mt-4 text-2xl font-bold leading-tight">{keepsake.title}</h2>
        <p className="font-story text-base [overflow-wrap:anywhere]">{line}</p>
        <p className="mt-2 text-base leading-snug">{keepsake.caption}</p>
      </div>
      {keepsake.note && <p className="mt-5 text-sm leading-relaxed text-stone-200">{keepsake.note}</p>}
      {others > 0 && <p className="mt-4 text-base text-stone-200">{others === 1 ? 'There is one more new picture' : `There are ${others} more new pictures`} in the book.</p>}
      <div className="mt-5 grid grid-cols-2 gap-3 pb-1">
        <button type="button" onClick={save} className="min-h-12 rounded-full bg-stone-700 hover:bg-stone-600 text-stone-100 font-semibold">Save picture</button>
        <button type="button" onClick={onClose} className="min-h-12 rounded-full bg-lamp hover:bg-lamp-deep text-ink font-bold">{heading ? 'Hang it up' : 'Close'}</button>
      </div>
      <p role="status" className="min-h-6 pt-2 text-center text-sm text-stone-200">{status}</p>
    </dialog>
  );
};
