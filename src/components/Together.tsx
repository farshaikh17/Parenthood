/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import type { LinkStatus } from '../share/link';
import { inviteLink, spaced } from '../share/secret';
import type { Parent } from '../types';
import { Section, field, quietButton } from './ui';

interface Props {
  babyName: string;
  me: Parent;
  other?: Parent;
  secret: string | null;
  status: LinkStatus;
  here: boolean;
  /** The other parent has been here, so the invitation can step back. */
  joined: boolean;
  /** Starts sharing. The name is for a second parent, when there isn't one yet. */
  onStart: (name?: string) => void;
  /** False when there's no connection to end it with. */
  onStop: () => boolean;
  onJoin: () => void;
}

/** Two phones, one baby. */
export const Together: React.FC<Props> = ({ babyName, me, other, secret, status, here, joined, onStart, onStop, onJoin }) => {
  const [name, setName] = useState('');
  const [said, setSaid] = useState('');
  const [show, setShow] = useState(false);
  if (!secret) {
    return (
      <Section title="Two phones, one baby" note={`${other ? other.name : 'Someone else'} can look after ${babyName} from their own phone. You'll see what each other is doing, and what happened while you weren't looking.`}>
        <form onSubmit={e => { e.preventDefault(); if (other || name.trim()) onStart(name.trim() || undefined); }} className="space-y-3">
          {!other && (
            <div>
              <label htmlFor="joining-name" className="block mb-1.5 text-base font-semibold">Who's joining you?</label>
              <input id="joining-name" required maxLength={40} pattern={'.*\\S.*'} title="Enter a name, not only spaces." autoComplete="off" value={name} onChange={e => setName(e.target.value)} className={field} />
            </div>
          )}
          <div className="flex flex-wrap gap-2.5">
            <button type="submit" className={quietButton}>{other ? `Invite ${other.name}` : 'Invite them'}</button>
            <button type="button" onClick={onJoin} className={quietButton}>I have a code</button>
          </div>
        </form>
        <p className="text-sm leading-relaxed text-stone-300">Sharing keeps a locked copy of {babyName} on our service so the phones can meet. Only phones with your invitation can open it.</p>
      </Section>
    );
  }
  const link = inviteLink(secret, location.href), them = other?.name ?? 'the other parent';
  const words = `Come and look after ${babyName} with me: ${link}\n\nOr open Parenthood, choose "I have a code", and enter ${spaced(secret)}`;
  const copy = async (what: string, done: string) => { try { await navigator.clipboard.writeText(what); setSaid(done); } catch { setSaid("This browser wouldn't copy it. Write the code down instead."); } };
  return (
    <Section title="Two phones, one baby" note={
      status === 'on' ? (here ? `${them} is here now.` : `${them} isn't here just now.`)
        : status === 'connecting' ? 'Connecting...'
          : status === 'unreadable' ? 'This phone needs the newest Parenthood before it can share. Close it, open it again, and check here.'
            : 'No connection. What you do is saved on this phone and goes across when you\'re back.'}>
      <p className="text-base text-stone-300">You're {me.name} on this phone.</p>
      {(!joined || show) && <div className="rounded-xl bg-stone-800 p-4 space-y-3">
        <p className="text-base font-semibold">Invite {them}</p>
        <p className="text-[min(1.25rem,5.2vw)] font-bold text-lamp select-all whitespace-nowrap" aria-label={`Code: ${spaced(secret).split('').join(' ')}`}>{spaced(secret)}</p>
        <div className="flex flex-wrap gap-2.5">
          {'share' in navigator && <button type="button" onClick={() => navigator.share({ text: words }).catch(() => {})} className={quietButton}>Send invitation</button>}
          <button type="button" onClick={() => copy(words, 'Invitation copied. Paste it into a message.')} className={quietButton}>Copy invitation</button>
        </div>
        <p role="status" className="text-base text-lamp empty:hidden">{said}</p>
        <p className="text-sm leading-relaxed text-stone-300">Anyone with this code can look after {babyName} and read the book, so send it only to {them}.</p>
      </div>}
      <div className="flex flex-wrap gap-2.5">
      {joined && !show && <button type="button" onClick={() => setShow(true)} className={quietButton}>Show the code</button>}
      <button type="button" onClick={() => {
        if (!window.confirm(`Stop sharing ${babyName}? The shared copy is deleted. Each phone keeps its own ${babyName}, and they go their separate ways.`)) return;
        if (!onStop()) setSaid('There\'s no connection, so sharing can\'t be stopped yet. Try again when you\'re online.');
      }} className={quietButton}>Stop sharing</button>
      </div>
      {joined && !show && <p role="status" className="text-base text-lamp empty:hidden">{said}</p>}
    </Section>
  );
};
