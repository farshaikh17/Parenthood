/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

/** The things on the shelf. Each stands on the bottom edge of a 56 by 52 box. */
const THINGS: Record<string, React.ReactNode> = {
  feed: <><path d="M22,14 q6,-14 12,0Z" fill="#e8a06a" /><rect x="17" y="13" width="22" height="8" rx="3" fill="#7db7e8" /><rect x="18" y="21" width="20" height="31" rx="6" fill="#e9f3fb" /><path d="M18,31 h20 v15 a6,6 0 0 1 -6,6 h-8 a6,6 0 0 1 -6,-6Z" fill="#fffdf6" /><path d="M31,29 h5 M31,36 h5 M31,43 h5" stroke="#9cb6cc" strokeWidth="2" strokeLinecap="round" /></>,
  feed_solids: <><path d="M8,30 h40 q-2,22 -14,22 h-12 q-12,0 -14,-22Z" fill="#84c597" /><path d="M11,30 q17,-14 34,0Z" fill="#e8762c" /><path d="M38,28 L47,7" stroke="#fff6e6" strokeWidth="4" strokeLinecap="round" /></>,
  burp: <><path d="M10,18 q18,-9 36,0 l-3,34 h-30Z" fill="#fffaf2" /><path d="M13,34 l31,1 M12,27 l33,1" stroke="#7db7e8" strokeWidth="3" /><path d="M10,18 q18,9 36,0 q-18,-9 -36,0Z" fill="#e6dccb" /></>,
  change_diaper: <><rect x="7" y="40" width="42" height="12" rx="6" fill="#fffaf2" /><rect x="9" y="28" width="38" height="12" rx="6" fill="#efe5d5" /><rect x="7" y="16" width="42" height="12" rx="6" fill="#fffaf2" /><path d="M12,22 h6 M38,22 h6" stroke="#f7c255" strokeWidth="4" strokeLinecap="round" /></>,
  cuddle: <><circle cx="17" cy="12" r="6" fill="#c98d5b" /><circle cx="39" cy="12" r="6" fill="#c98d5b" /><ellipse cx="28" cy="40" rx="17" ry="13" fill="#c98d5b" /><circle cx="28" cy="20" r="14" fill="#d79c68" /><ellipse cx="28" cy="25" rx="6" ry="4.5" fill="#f6dfc4" /><circle cx="22" cy="18" r="1.9" fill="#3a2436" /><circle cx="34" cy="18" r="1.9" fill="#3a2436" /><circle cx="28" cy="23.4" r="1.8" fill="#3a2436" /><ellipse cx="28" cy="42" rx="9" ry="8" fill="#f6dfc4" /></>,
  put_to_sleep: <><path d="M6,16 V52 M50,16 V52" stroke="#d49c66" strokeWidth="5" strokeLinecap="round" /><path d="M6,24 H50 M6,45 H50" stroke="#d49c66" strokeWidth="4" /><path d="M15,24 V45 M24,24 V45 M33,24 V45 M42,24 V45" stroke="#eebd86" strokeWidth="3" /><path d="M31,3 a8,8 0 1 0 7,12 a7,7 0 0 1 -7,-12Z" fill="#ffe08f" /></>,
  observe: <><rect x="8" y="10" width="40" height="42" rx="20" fill="#e8a06a" /><rect x="13" y="15" width="30" height="33" rx="15" fill="#cdebfb" /><path d="M20,38 L33,22 M28,41 L38,28" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" /></>,
  tummy_time: <><rect x="3" y="44" width="50" height="8" rx="4" fill="#ee8fa5" /><circle cx="20" cy="31" r="13" fill="#f7c255" /><path d="M8,28 q12,-8 24,0" stroke="#fff6e6" strokeWidth="4" fill="none" /><rect x="34" y="28" width="16" height="16" rx="3" fill="#7db7e8" /></>,
  bathe: <><path d="M6,28 h44 q0,24 -14,24 h-16 q-14,0 -14,-24Z" fill="#fffaf2" /><g fill="#a9dcf5"><circle cx="15" cy="24" r="6" /><circle cx="25" cy="20" r="8" /><circle cx="37" cy="23" r="7" /><circle cx="33" cy="8" r="3.5" /><circle cx="20" cy="7" r="2.5" /></g></>,
  play: <><path d="M10,30 h36 l-4,22 h-28Z" fill="#7db7e8" /><path d="M8,30 h40" stroke="#fff6e6" strokeWidth="4" strokeLinecap="round" /><path d="M15,12 h26 l-3,16 h-20Z" fill="#f7c255" /><path d="M13,12 h30" stroke="#fff6e6" strokeWidth="4" strokeLinecap="round" /><circle cx="28" cy="5" r="5" fill="#d9634b" /></>,
  outing: <><path d="M8,24 h32 q0,18 -16,18 q-16,0 -16,-18Z" fill="#4a7fbd" /><path d="M8,24 a18,18 0 0 1 18,-18 v18Z" fill="#7db7e8" /><path d="M40,24 l9,-13" stroke="#fff6e6" strokeWidth="4" strokeLinecap="round" /><circle cx="15" cy="47" r="5" fill="#fff6e6" /><circle cx="33" cy="47" r="5" fill="#fff6e6" /></>,
  parent_break: <><path d="M10,22 h30 v18 q0,12 -12,12 h-6 q-12,0 -12,-12Z" fill="#ee8fa5" /><path d="M40,27 q11,0 9,9 q-2,8 -11,6" stroke="#ee8fa5" strokeWidth="4.5" fill="none" /><path d="M19,16 q-4,-5 0,-9 M29,16 q-4,-5 0,-9" stroke="#fff6e6" strokeWidth="3" fill="none" strokeLinecap="round" /></>,
};

export const CareIcon: React.FC<{ kind: string }> = ({ kind }) => (
  <svg viewBox="0 0 56 52" width="56" height="52" className="max-w-full h-auto" aria-hidden="true">{THINGS[kind]}</svg>
);
