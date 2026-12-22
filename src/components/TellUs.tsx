/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Section, field, quietButton } from './ui';

const ISSUES = 'https://github.com/farshaikh17/Parenthood/issues/new';

/** Something didn't make sense. The app sends nothing itself: the player decides where the words go. */
export const TellUs: React.FC<{ about: string }> = ({ about }) => {
  const [text, setText] = useState('');
  const [said, setSaid] = useState('');
  const message = `${text.trim()}\n\n${about}`;
  const ready = text.trim().length > 0;
  const copy = async () => {
    try { await navigator.clipboard.writeText(message); setSaid('Copied.'); }
    catch { setSaid("This browser wouldn't copy it. Select the words and copy them yourself."); }
  };
  return (
    <Section title="Something didn't make sense?" note="Say what you did, and what happened. It stays here until you send it.">
      <textarea aria-label="What happened" rows={4} maxLength={1500} value={text} onChange={e => { setText(e.target.value); setSaid(''); }} placeholder="I put the baby in the cot and..." className={`${field} py-3 leading-relaxed`} />
      <div className="flex flex-wrap gap-2.5">
        <a
          href={ready ? `${ISSUES}?title=${encodeURIComponent(text.trim().split('\n')[0].slice(0, 70))}&body=${encodeURIComponent(message)}` : undefined}
          aria-disabled={!ready} target="_blank" rel="noopener noreferrer" className={`${quietButton} inline-flex items-center ${ready ? '' : 'opacity-55'}`}
        >Post it on GitHub</a>
        {'share' in navigator && <button type="button" disabled={!ready} onClick={() => navigator.share({ text: message }).catch(() => {})} className={`${quietButton} disabled:opacity-55`}>Share</button>}
        <button type="button" disabled={!ready} onClick={copy} className={`${quietButton} disabled:opacity-55`}>Copy</button>
      </div>
      <p role="status" className="text-base text-lamp empty:hidden">{said}</p>
      <p className="text-sm leading-relaxed text-stone-300">GitHub needs a free account, and anyone can read what's posted there, so leave out anything private. We add only this: {about}</p>
    </Section>
  );
};
