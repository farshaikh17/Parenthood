/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BabyAppearance, BabyMood, DevelopmentalStage } from '../types';
import { BabyFigure, TummyFigure } from './BabyFigure';
import { SKIN_TONES } from './appearance';
import { Cues } from './cues';
import { KeepsakeArt } from './KeepsakeArt';

export type CareMoment = 'feed' | 'nurse' | 'feed_solids' | 'burp' | 'change_diaper' | 'cuddle' | 'put_to_sleep' | 'observe' | 'parent_break' | 'tummy_time' | 'bathe';

type Light = 'night' | 'dawn' | 'day' | 'dusk';
const LIGHTS: Record<Light, { wall: string; stripe: string; floor: string; board: string; rug: string; rug2: string; sky: [string, string]; curtain: string; mat: [string, string]; frame: string }> = {
  night: { wall: '#35306b', stripe: '#3b3674', floor: '#4b3a5f', board: '#41325a', rug: '#6a5a9c', rug2: '#7b6bae', sky: ['#121437', '#2b2d66'], curtain: '#59509a', mat: ['#8f82c4', '#a99edb'], frame: '#7a6cae' },
  dawn: { wall: '#eeb6a0', stripe: '#f2c0aa', floor: '#b9795d', board: '#a96c53', rug: '#f8dcb4', rug2: '#f1c98f', sky: ['#7f8fd0', '#ffc59a'], curtain: '#fae0cb', mat: ['#fff3e0', '#f0b58f'], frame: '#fff1e2' },
  day: { wall: '#a9d6d0', stripe: '#b3ddd7', floor: '#d3a06f', board: '#c49060', rug: '#fbf0d3', rug2: '#f2d694', sky: ['#6fbdf0', '#cdebfb'], curtain: '#fff3d9', mat: ['#fffdf4', '#f3c877'], frame: '#fffaf0' },
  dusk: { wall: '#a17cae', stripe: '#aa86b7', floor: '#80566a', board: '#744d62', rug: '#e8b9b4', rug2: '#dd9d9c', sky: ['#4a3f8f', '#ff9d76'], curtain: '#e7bfc6', mat: ['#f6dcd4', '#dba0a8'], frame: '#f3d9d6' },
};
const lightAt = (h: number): Light => (h < 5 || h >= 21 ? 'night' : h < 8 ? 'dawn' : h < 18 ? 'day' : 'dusk');

interface NurseryProps {
  look: BabyAppearance;
  mood: BabyMood;
  stage: DevelopmentalStage;
  cues: Cues;
  /** Local hour, fractional. */
  hour: number;
  moment?: CareMoment | null;
  /** Newest last. The last five hang on the wall. */
  pictures?: string[];
  carer?: number;
  className?: string;
}

const JUMPERS = [{ base: '#d9634b', rib: '#c9543d' }, { base: '#4a7fbd', rib: '#3e70ac' }];

/**
 * The baby's room. Draws past its own frame on every side, so it fills any shape of
 * container without stretching or cropping the baby.
 */
export const Nursery: React.FC<NurseryProps> = ({ look, mood, stage, cues, hour, moment = null, pictures = [], carer = 0, className }) => {
  const id = React.useId().replace(/:/g, '');
  const light = lightAt(hour), c = LIGHTS[light];
  const dark = light === 'night';
  const lamp = dark || light === 'dusk';
  const asleep = mood === 'sleeping_deep' || mood === 'sleeping_light';
  const inCot = (asleep && moment !== 'cuddle' && moment !== 'bathe') || moment === 'put_to_sleep' || moment === 'parent_break';
  const held = moment === 'cuddle' || moment === 'nurse' || moment === 'burp' || moment === 'feed';
  const jumper = JUMPERS[carer] ?? JUMPERS[0], skin = SKIN_TONES[look.skin];
  const eating = moment === 'feed' || moment === 'nurse' || moment === 'feed_solids';
  // Sun by day, moon by night, each crossing the window once
  const arc = dark ? ((hour + 24 - 21) % 24) / 8 : (hour - 5) / 16;
  const orb = { x: 62 + arc * 76, y: 92 - Math.sin(Math.PI * arc) * 36 };

  return (
    <svg className={className} viewBox="0 0 400 430" preserveAspectRatio="xMidYMax meet" style={{ overflow: 'visible' }} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c.sky[0]} /><stop offset="1" stopColor={c.sky[1]} /></linearGradient>
        <radialGradient id={`${id}lamp`}><stop offset="0" stopColor="#ffd98a" stopOpacity=".75" /><stop offset=".45" stopColor="#ffc163" stopOpacity=".25" /><stop offset="1" stopColor="#ffc163" stopOpacity="0" /></radialGradient>
        <clipPath id={`${id}win`}><rect x="50" y="34" width="100" height="112" rx="50" /></clipPath>
        <pattern id={`${id}wall`} width="44" height="44" patternUnits="userSpaceOnUse"><rect width="44" height="44" fill={c.wall} /><circle cx="11" cy="11" r="2.6" fill={c.stripe} /><circle cx="33" cy="33" r="2.6" fill={c.stripe} /></pattern>
      </defs>

      <rect x="-1200" y="-900" width="2800" height="1130" fill={`url(#${id}wall)`} />
      <rect x="-1200" y="226" width="2800" height="900" fill={c.floor} />
      <g stroke={c.board} strokeWidth="2">{[270, 330, 400].map(y => <path key={y} d={`M-1200,${y} H1600`} />)}</g>
      <rect x="-1200" y="216" width="2800" height="11" fill={c.frame} />

      {/* Window: the sky follows the player's own clock */}
      <rect x="43" y="27" width="114" height="126" rx="57" fill={c.frame} />
      <g clipPath={`url(#${id}win)`}>
        <rect x="50" y="34" width="100" height="112" fill={`url(#${id}sky)`} />
        {dark && <g fill="#fff3c4">{[[66, 62, 1.6], [84, 48, 1.2], [118, 54, 1.7], [134, 78, 1.2], [72, 96, 1.3], [104, 84, 1.1], [126, 104, 1.5]].map(([x, y, r], i) => <circle key={i} className={i % 2 ? 'room-twinkle' : 'room-twinkle baby-late'} cx={x} cy={y} r={r} />)}</g>}
        {dark ? <path transform={`translate(${orb.x} ${orb.y}) rotate(-35)`} d="M3,-12 A12.4,12.4 0 1 0 3,12 A15,15 0 0 1 3,-12Z" fill="#ffeeb8" /> : <circle cx={orb.x} cy={orb.y} r="13" fill={light === 'day' ? '#fff0a8' : '#ffd37a'} />}
        <path d="M40,134 Q70,108 100,128 Q130,110 160,132 V160 H40Z" fill={dark ? '#1c1e4c' : light === 'day' ? '#79b98b' : '#6b5c93'} />
      </g>
      <path d="M100,34 V146 M50,92 H150" stroke={c.frame} strokeWidth="5" />
      <path d="M34,20 Q62,70 36,158 H22 V20Z M166,20 Q138,70 164,158 H178 V20Z" fill={c.curtain} />
      <path d="M12,20 H188" stroke={c.frame} strokeWidth="6" strokeLinecap="round" />

      {/* A string of pictures: one for each first */}
      <path d="M196,44 Q294,78 396,40" stroke={c.frame} strokeWidth="2.5" fill="none" />
      {pictures.slice(-5).map((pid, i, list) => {
        const x = 214 + i * 36, t = (x - 196) / 200, y = 44 + 4 * t * (1 - t) * 17 - t * 4;
        const newest = i === list.length - 1;
        return (
          <g key={pid} className={newest ? 'room-hang' : undefined} style={{ transformOrigin: `${x + 14}px ${y}px` }}>
            <g transform={`rotate(${[-4, 3, -2, 4, -3][i]} ${x + 14} ${y})`}>
              <rect x={x} y={y} width="29" height="36" rx="2" fill="#fffdf6" />
              <KeepsakeArt id={pid} look={look} x={x + 3} y={y + 3} width={23} height={23} />
              <rect x={x + 11} y={y - 4} width="7" height="9" rx="2" fill="#e8a06a" />
            </g>
          </g>
        );
      })}

      {/* Lamp */}
      <path d="M352,216 V152" stroke={c.frame} strokeWidth="5" /><ellipse cx="352" cy="218" rx="19" ry="5" fill={c.frame} />
      <path d="M334,118 H370 L382,154 H322Z" fill={lamp ? '#ffd27a' : '#f4e3c0'} />
      {lamp && <circle cx="352" cy="146" r="170" fill={`url(#${id}lamp)`} />}

      {/* Rug, and the cot when it's time to sleep. The cot stays bare. */}
      <ellipse cx="200" cy="322" rx="176" ry="92" fill={c.rug2} />
      <ellipse cx="200" cy="322" rx="160" ry="80" fill={c.rug} />
      {!inCot && (
        <g>
          {/* A play mat seen from above, so it's clear the baby is lying on it */}
          <rect x="76" y="172" width="248" height="246" rx="34" fill={c.mat[0]} />
          <rect x="88" y="184" width="224" height="222" rx="25" fill="none" stroke={c.mat[1]} strokeWidth="5" strokeDasharray="11 10" strokeLinecap="round" />
          <g fill={c.mat[1]}>{[[114, 214], [286, 214], [114, 376], [286, 376]].map(([x, y]) => <path key={`${x}${y}`} d={`M${x},${y - 10} l3,7 8,1 -6,5 2,8 -7,-4 -7,4 2,-8 -6,-5 8,-1Z`} />)}</g>
        </g>
      )}
      {inCot && (
        <g className="room-cot">
          <rect x="92" y="166" width="216" height="256" rx="30" fill="#b9814f" />
          <rect x="104" y="178" width="192" height="232" rx="22" fill={dark ? '#e6e0f3' : '#fffaf0'} />
          <g stroke="#d49c66" strokeWidth="6" strokeLinecap="round">{[196, 224, 252, 280, 308, 336, 364, 392].map(y => <path key={y} d={`M95,${y} H104 M296,${y} H305`} />)}</g>
        </g>
      )}
      {!inCot && !held && stage !== 'newborn' && <g><circle cx="66" cy="352" r="17" fill="#ee8fa5" /><path d="M50,346 Q66,336 82,346" stroke="#fff6e6" strokeWidth="4" fill="none" /></g>}
      {!inCot && !held && stage === 'infant_4_6mo' && <g><rect x="312" y="338" width="30" height="30" rx="5" fill="#7db7e8" /><rect x="326" y="312" width="27" height="27" rx="5" fill="#f7c255" /></g>}

      {held && (
        <g className="room-fade">
          {/* Looking down at the baby in your arms: the jumper fills the view */}
          <defs><pattern id={`${id}knit`} width="16" height="20" patternUnits="userSpaceOnUse"><rect width="16" height="20" fill={jumper.base} /><path d="M1,3 L8,10 L15,3 M1,13 L8,20 L15,13" stroke={jumper.rib} strokeWidth="3" fill="none" /></pattern></defs>
          <rect x="-1200" y="-900" width="2800" height="2200" fill={`url(#${id}knit)`} />
        </g>
      )}

      <g className={held ? 'room-rock' : moment === 'observe' ? 'room-lean-in' : undefined} style={{ transformOrigin: held ? '200px 520px' : '200px 260px' }}>
        <g transform={held ? 'translate(200 232) rotate(-7) scale(1.75)' : `translate(200 ${inCot ? 290 : moment === 'tummy_time' ? 316 : 296}) scale(${inCot ? 0.95 : moment === 'tummy_time' ? 1.02 : 1.14})`}>
          {moment === 'tummy_time'
            ? <TummyFigure look={look} stage={stage} />
            : <BabyFigure look={look} mood={inCot && !asleep ? 'drowsy' : mood} stage={stage} cues={cues} feeding={eating} bundled={held} />}
        </g>
        {held && (
          <g fill="none" strokeLinecap="round">
            <path d="M-260,470 Q60,420 268,372" stroke={jumper.rib} strokeWidth="104" /><path d="M-260,462 Q60,412 262,366" stroke={jumper.base} strokeWidth="92" />
            <path d="M286,362 Q312,350 322,330" stroke={skin.shade} strokeWidth="60" /><path d="M286,360 Q310,349 319,329" stroke={skin.base} strokeWidth="54" />
            <path d="M300,322 l14,-22 M318,326 l17,-18 M331,338 l18,-11" stroke={skin.base} strokeWidth="19" />
          </g>
        )}
        {moment === 'bathe' && (
          <g className="room-fresh">
            <path d="M70,312 Q200,344 330,312 Q328,440 256,446 H144 Q72,440 70,312Z" fill="#fffaf2" />
            <path d="M70,312 Q200,344 330,312 Q200,286 70,312Z" fill="#a9dcf5" />
            <g fill="#ffffff">{[[104, 312, 14], [130, 322, 17], [160, 328, 13], [240, 328, 14], [270, 322, 18], [298, 312, 13]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} />)}</g>
          </g>
        )}
        {moment === 'burp' && <g className="room-pat"><path d="M330,262 H264" stroke={skin.base} strokeWidth="48" strokeLinecap="round" fill="none" /><path d="M640,232 Q420,252 312,262" stroke={jumper.rib} strokeWidth="78" fill="none" /><path d="M640,232 Q420,252 316,262" stroke={jumper.base} strokeWidth="68" fill="none" /><path d="M262,246 h-26 M262,262 h-31 M262,277 h-25" stroke={skin.base} strokeWidth="15" strokeLinecap="round" /></g>}
        {moment === 'feed' && <g transform="translate(200 206) rotate(-38) scale(1.7)"><g className="room-bottle"><path d="M-7,0 q7,-18 14,0Z" fill="#e8a06a" /><rect x="-15" y="0" width="30" height="10" rx="4" fill="#7db7e8" /><rect x="-13" y="10" width="26" height="60" rx="9" fill="#e9f3fb" /><rect className="room-milk" x="-13" y="20" width="26" height="50" rx="9" fill="#fffdf6" style={{ transformOrigin: '0px 70px' }} /><path d="M2,30 h7 M2,40 h7 M2,50 h7" stroke="#9cb6cc" strokeWidth="2" strokeLinecap="round" /></g></g>}
        {moment === 'feed_solids' && <g transform="translate(206 276)"><g className="room-bottle"><ellipse cx="0" cy="0" rx="10" ry="13" fill="#fff6e6" /><ellipse cx="0" cy="-1" rx="6.5" ry="8" fill="#e8762c" /><rect x="-3" y="10" width="6" height="60" rx="3" fill="#fff6e6" /></g></g>}
        {moment === 'change_diaper' && <g className="room-fresh"><path d="M170,346 Q200,337 230,346 Q234,372 214,377 Q200,381 186,377 Q166,372 170,346Z" fill="#ffffff" /><path d="M177,353 l9,4 M223,353 l-9,4" stroke="#7db7e8" strokeWidth="5" strokeLinecap="round" /></g>}
      </g>

      {/* Taking a break: the room dims, a mug steams */}
      {moment === 'parent_break' && <g className="room-fade"><rect x="-1200" y="-900" width="2800" height="2200" fill="#171229" opacity=".45" /><g transform="translate(-120 40)"><path d="M160,300 h70 v44 q0,22 -22,22 h-26 q-22,0 -22,-22Z" fill="#f7c255" /><path d="M230,312 q24,0 22,18 q-2,16 -24,14" fill="none" stroke="#f7c255" strokeWidth="9" /><path className="room-steam" d="M180,288 q-8,-12 0,-22 q8,-10 0,-22 M208,288 q-8,-12 0,-22 q8,-10 0,-22" fill="none" stroke="#fff6e6" strokeWidth="5" strokeLinecap="round" /></g></g>}
    </svg>
  );
};
