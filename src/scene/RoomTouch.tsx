/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BabyMood, DevelopmentalStage } from '../types';
import { SKIN_TONES } from './appearance';
import { BabyAppearance } from '../types';
import { poseFor, sizeAt } from './BabyFigure';
import { babyPlace, isAsleep, JUMPERS } from './Nursery';
import { Cues } from './cues';
import { handPosition, Touch, TouchZone, TOUCH_LABELS } from './touch';

interface Props {
  name: string;
  look: BabyAppearance;
  mood: BabyMood;
  stage: DevelopmentalStage;
  cues: Cues;
  touch: Touch | null;
  carer: number;
  pictures: number;
  lampOn: boolean;
  musicOn: boolean;
  cat: boolean;
  onTouch: (zone: TouchZone) => void;
  onLamp: () => void;
  onMusic: () => void;
  sibling?: string | null;
  onSibling: () => void;
  onCat: () => void;
  onPictures: () => void;
}

const Spot: React.FC<{ label: string; pressed?: boolean; onPress: () => void; children: React.ReactElement }> = ({ label, pressed, onPress, children }) => (
  <g
    role="button" tabIndex={0} aria-label={label} aria-pressed={pressed} className="room-spot"
    onClick={onPress}
    onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPress(); } }}
  >{children}</g>
);

/** Everything in the room that answers when you touch it. Sits exactly on top of the drawing. */
export const RoomTouch: React.FC<Props> = ({ name, look, mood, stage, cues, touch, carer, pictures, lampOn, musicOn, cat, onTouch, onLamp, onMusic, onCat, onPictures, sibling, onSibling }) => {
  const asleep = isAsleep(mood), pose = asleep ? 'lie' : poseFor(stage, mood), place = babyPlace(asleep, pose), size = place.scale * sizeAt(stage);
  const hand = handPosition(mood, cues), skin = SKIN_TONES[look.skin], sleeve = JUMPERS[carer] ?? JUMPERS[0];
  // Where the grown-up's fingertip lands for each part
  const tip: Record<TouchZone, [number, number]> = { cheek: [44, -26], tummy: [6, 34], nappy: [8, 70], hand, foot: pose === 'sit' ? [50, 92] : [30, 108] };
  return (
    <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 400 430" preserveAspectRatio="xMidYMax meet" style={{ overflow: 'visible' }} role="group" aria-label={`${name}'s room`}>
      <Spot label={lampOn ? 'Turn the lamp off' : 'Turn the lamp on'} onPress={onLamp}><rect x="318" y="112" width="68" height="108" rx="14" /></Spot>
      <Spot label={musicOn ? 'Stop the music box' : 'Wind up the music box'} onPress={onMusic}><rect x="208" y="92" width="86" height="76" rx="12" /></Spot>
      {cat && <Spot label="A cat at the window" onPress={onCat}><rect x="46" y="86" width="72" height="62" rx="16" /></Spot>}
      {sibling && <Spot label={`Say hello to ${sibling}`} onPress={onSibling}><rect x="4" y="162" width="72" height="146" rx="24" /></Spot>}
      {pictures > 0 && <Spot label={`Pictures on the wall: ${pictures}. Open the book.`} onPress={onPictures}><rect x="204" y="34" width="190" height="56" rx="10" /></Spot>}
      <g transform={`translate(${place.x} ${place.y}) scale(${size})`}>
        <Spot label={TOUCH_LABELS.cheek(name)} onPress={() => onTouch('cheek')}><circle cx="0" cy="-46" r="52" /></Spot>
        {!asleep && <Spot label={TOUCH_LABELS.foot(name)} onPress={() => onTouch('foot')}><ellipse cx="0" cy="98" rx={pose === 'sit' ? 66 : 50} ry="24" /></Spot>}
        {!asleep && <Spot label={TOUCH_LABELS.nappy(name)} onPress={() => onTouch('nappy')}><ellipse cx="0" cy="68" rx="32" ry="21" /></Spot>}
        <Spot label={TOUCH_LABELS.tummy(name)} onPress={() => onTouch('tummy')}><ellipse cx="0" cy="24" rx="32" ry="27" /></Spot>
        <Spot label={TOUCH_LABELS.hand(name)} onPress={() => onTouch('hand')}><circle cx={hand[0]} cy={hand[1]} r="23" /></Spot>
        {touch && (
          <g key={touch.key} transform={`translate(${tip[touch.zone][0]} ${tip[touch.zone][1]})`} aria-hidden="true">
            <g className={touch.zone === 'cheek' || touch.zone === 'foot' ? 'touch-finger touch-finger--stroke' : 'touch-finger'}>
              {/* A pointing hand: one finger out, the others folded, a woolly cuff */}
              <path d="M88,104 L240,330" stroke={sleeve.base} strokeWidth="62" /><path d="M80,108 L112,84" stroke={sleeve.rib} strokeWidth="9" strokeLinecap="round" />
              <path d="M4,4 L52,62" stroke={skin.shade} strokeWidth="25" strokeLinecap="round" />
              <path d="M48,42 q26,-10 40,14 l16,28 l-30,24 l-26,-22 q-18,-20 0,-44Z" fill={skin.base} stroke={skin.shade} strokeWidth="2.5" />
              <path d="M4,4 L54,64" stroke={skin.base} strokeWidth="21" strokeLinecap="round" />
              <path d="M52,40 q12,4 14,16 M66,42 q12,5 13,17 M38,74 q12,12 24,8" fill="none" stroke={skin.shade} strokeWidth="2.5" strokeLinecap="round" />
              <ellipse cx="2" cy="2" rx="6" ry="7.5" fill="#fff" opacity=".4" transform="rotate(-40)" />
            </g>
            {/* Small fingers closing round the big one */}
            {touch.reaction === 'grip' && <path className="touch-grip" d="M2,14 L16,2 M9,21 L23,9" stroke={skin.shade} strokeWidth="7" strokeLinecap="round" />}
          </g>
        )}
      </g>
    </svg>
  );
};
