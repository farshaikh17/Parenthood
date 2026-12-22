/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from 'react';
import { BabyAppearance, BabyMood, DevelopmentalStage, RoomStyle, Sibling } from '../types';
import { BabyFigure, poseFor, ToddlerFigure, TummyFigure, type Pose } from './BabyFigure';
import { SightArt, ToyArt } from './SightArt';
import { inLight, PLAIN_ROOM, RUGS, WALLS } from './roomStyle';
import { SKIN_TONES } from './appearance';
import { Cues } from './cues';
import { KeepsakeArt } from './KeepsakeArt';
import { Touch } from './touch';
import { Season, Weather } from './outside';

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
  /** The other parent has the baby, so the mat is empty. */
  babyAway?: boolean;
  className?: string;
  touch?: Touch | null;
  /** Overrides the lamp; by default it comes on at dusk. */
  lampOn?: boolean | null;
  weather?: Weather;
  cat?: boolean;
  /** The cat has just been noticed. */
  catLooking?: boolean;
  musicBox?: boolean;
  season?: Season;
  room?: RoomStyle;
  /** The older child, when they're up. */
  sibling?: Sibling | null;
  siblingWaving?: boolean;
  /** Small wooden keepsakes on the windowsill, by the id of the thing seen. */
  sill?: string[];
  /** The soft toy that lives on the rug. Never in the cot. */
  toy?: string;
  /** Rocked by the player instead of by itself. Reads --sway from the element around it. */
  handRocked?: boolean;
  /** For tall, full-screen views: the baby sits in the middle, not at the bottom. */
  centred?: boolean;
}

/** A small child is in bed from eight until seven. */
export const siblingUp = (hour: number) => hour >= 7 && hour < 20;
/** The lamp comes on by itself in the evening. */
export const lampByDefault = (hour: number) => ['night', 'dusk'].includes(lightAt(hour));
export const isAsleep = (mood: BabyMood) => mood === 'sleeping_deep' || mood === 'sleeping_light';
/** Where the baby lies when nobody is holding them, in the room's own units. */
export const babyPlace = (inCot: boolean, pose: Pose = 'lie') =>
  inCot ? { x: 200, y: 290, scale: 0.95 } : pose === 'stand' ? { x: 200, y: 276, scale: 1 } : pose === 'sit' ? { x: 200, y: 284, scale: 1.06 } : { x: 200, y: 296, scale: 1.14 };

export const JUMPERS = [{ base: '#d9634b', rib: '#c9543d' }, { base: '#4a7fbd', rib: '#3e70ac' }];

/**
 * The baby's room. Draws past its own frame on every side, so it fills any shape of
 * container without stretching or cropping the baby.
 */
export const Nursery: React.FC<NurseryProps> = ({ look, mood, stage, cues, hour, moment = null, pictures = [], carer = 0, className, touch = null, lampOn = null, weather = 'clear', cat = false, catLooking = false, musicBox = false, toy, season = 'summer', room = PLAIN_ROOM, sibling = null, siblingWaving = false, sill = [], handRocked = false, centred = false, babyAway = false }) => {
  const id = React.useId().replace(/:/g, '');
  const light = lightAt(hour), paper = WALLS[room.wall], rug = RUGS[room.rug];
  const c = { ...LIGHTS[light], ...(room.wall !== 'mint' && { wall: inLight(paper.base, light), stripe: inLight(paper.mark, light) }), ...(room.rug !== 'cream' && { rug: inLight(rug.base, light), rug2: inLight(rug.edge, light) }) };
  const dark = light === 'night';
  const lamp = lampOn ?? lampByDefault(hour);
  const asleep = isAsleep(mood);
  const inCot = (asleep && moment !== 'cuddle' && moment !== 'bathe') || moment === 'put_to_sleep' || moment === 'parent_break';
  const held = moment === 'cuddle' || moment === 'nurse' || moment === 'burp' || moment === 'feed';
  const jumper = JUMPERS[carer] ?? JUMPERS[0], skin = SKIN_TONES[look.skin];
  const eating = moment === 'feed' || moment === 'nurse' || moment === 'feed_solids';
  // Sun by day, moon by night, each crossing the window once
  const arc = dark ? ((hour + 24 - 21) % 24) / 8 : (hour - 5) / 16;
  const orb = { x: 62 + arc * 76, y: 92 - Math.sin(Math.PI * arc) * 36 };

  // The baby's eyes follow the pointer. Written straight to the element, so nothing re-renders.
  const svg = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const look = (e: PointerEvent) => {
      const el = svg.current;
      if (!el) return;
      const box = el.getBoundingClientRect(), dx = e.clientX - (box.left + box.width / 2), dy = e.clientY - (box.top + box.height * 0.56);
      const far = Math.max(1, Math.hypot(dx, dy)), reach = Math.min(1, far / 140);
      el.style.setProperty('--gaze-x', `${((dx / far) * reach * 4).toFixed(2)}px`);
      el.style.setProperty('--gaze-y', `${((dy / far) * reach * 3.2).toFixed(2)}px`);
    };
    window.addEventListener('pointermove', look, { passive: true });
    window.addEventListener('pointerdown', look, { passive: true });
    return () => { window.removeEventListener('pointermove', look); window.removeEventListener('pointerdown', look); };
  }, []);
  const pose = !inCot && (!moment || moment === 'observe' || moment === 'feed_solids') ? poseFor(stage, mood) : 'lie';
  const place = babyPlace(inCot, pose);
  const grey = weather !== 'clear';

  return (
    <svg ref={svg} className={className} viewBox="0 0 400 430" preserveAspectRatio={centred ? 'xMidYMid meet' : 'xMidYMax meet'} style={{ overflow: 'visible' }} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c.sky[0]} /><stop offset="1" stopColor={c.sky[1]} /></linearGradient>
        <radialGradient id={`${id}lamp`}><stop offset="0" stopColor="#ffd98a" stopOpacity=".75" /><stop offset=".45" stopColor="#ffc163" stopOpacity=".25" /><stop offset="1" stopColor="#ffc163" stopOpacity="0" /></radialGradient>
        <clipPath id={`${id}win`}><rect x="50" y="34" width="100" height="112" rx="50" /></clipPath>
        <pattern id={`${id}rain`} width="22" height="33" patternUnits="userSpaceOnUse"><path d="M8,2 l-4,12 M19,17 l-4,12" stroke={dark ? '#a9b6ee' : '#ffffff'} strokeWidth="1.7" strokeLinecap="round" opacity=".7" /></pattern>
        <pattern id={`${id}wall`} width="44" height="44" patternUnits="userSpaceOnUse"><rect width="44" height="44" fill={c.wall} />{room.wall === 'sun' ? <rect x="0" width="22" height="44" fill={c.stripe} />
          : room.wall === 'rose' ? <path d="M11,3 q9,8 0,17 q-9,-9 0,-17Z M33,25 q9,8 0,17 q-9,-9 0,-17Z" fill={c.stripe} />
            : room.wall === 'sky' ? <path d="M11,4 l2,5 5,0 -4,3.500 1.500,5 -4.500,-3 -4.500,3 1.500,-5 -4,-3.500 5,0Z M33,27 l1.400,3.500 3.500,0 -2.800,2.400 1,3.500 -3.100,-2 -3.100,2 1,-3.500 -2.800,-2.400 3.500,0Z" fill={c.stripe} />
              : <><circle cx="11" cy="11" r="2.6" fill={c.stripe} /><circle cx="33" cy="33" r="2.6" fill={c.stripe} /></>}</pattern>
        <pattern id={`${id}fall`} width="130" height="120" patternUnits="userSpaceOnUse">{weather === 'snow' ? <g fill="#fff"><circle cx="36" cy="81" r="2.0" /><circle cx="66" cy="86" r="2.0" /><circle cx="83" cy="7" r="2.4" /><circle cx="66" cy="39" r="2.0" /><circle cx="113" cy="76" r="1.9" /><circle cx="7" cy="91" r="2.2" /><circle cx="26" cy="103" r="2.4" /><circle cx="11" cy="44" r="2.2" /><circle cx="111" cy="40" r="1.9" /><circle cx="98" cy="55" r="2.2" /><circle cx="123" cy="60" r="1.8" /><circle cx="18" cy="10" r="1.5" /><circle cx="33" cy="39" r="2.5" /><circle cx="61" cy="105" r="2.1" /><circle cx="44" cy="59" r="1.9" /><circle cx="95" cy="26" r="2.1" /><circle cx="97" cy="89" r="1.6" /></g> : <g fill={season === 'autumn' ? '#e2803f' : '#f8c3d0'}><ellipse cx="85" cy="38" rx="3.7" ry="2.1" transform="rotate(-51 85 38)" /><ellipse cx="107" cy="94" rx="3.9" ry="2.2" transform="rotate(-43 107 94)" /><ellipse cx="9" cy="113" rx="3.5" ry="1.9" transform="rotate(19 9 113)" /><ellipse cx="37" cy="89" rx="3.1" ry="1.7" transform="rotate(19 37 89)" /><ellipse cx="26" cy="20" rx="3.4" ry="1.9" transform="rotate(-4 26 20)" /><ellipse cx="117" cy="37" rx="3.4" ry="1.9" transform="rotate(-44 117 37)" /><ellipse cx="55" cy="26" rx="3.7" ry="2.1" transform="rotate(-44 55 26)" /></g>}</pattern>
      </defs>

      <rect x="-1200" y="-900" width="2800" height="1130" fill={`url(#${id}wall)`} />
      <rect x="-1200" y="226" width="2800" height="900" fill={c.floor} />
      <g stroke={c.board} strokeWidth="2">{[270, 330, 400].map(y => <path key={y} d={`M-1200,${y} H1600`} />)}</g>
      <rect x="-1200" y="216" width="2800" height="11" fill={c.frame} />

      {/* Window: the sky follows the player's own clock */}
      <rect x="43" y="27" width="114" height="126" rx="57" fill={c.frame} />
      <g clipPath={`url(#${id}win)`}>
        <rect x="50" y="34" width="100" height="112" fill={`url(#${id}sky)`} />
        {dark && !grey && <g fill="#fff3c4">{[[66, 62, 1.6], [84, 48, 1.2], [118, 54, 1.7], [134, 78, 1.2], [72, 96, 1.3], [104, 84, 1.1], [126, 104, 1.5]].map(([x, y, r], i) => <circle key={i} className={i % 2 ? 'room-twinkle' : 'room-twinkle baby-late'} cx={x} cy={y} r={r} />)}</g>}
        {dark ? <path transform={`translate(${orb.x} ${orb.y}) rotate(-35)`} d="M3,-12 A12.4,12.4 0 1 0 3,12 A15,15 0 0 1 3,-12Z" fill="#ffeeb8" /> : <circle cx={orb.x} cy={orb.y} r="13" fill={light === 'day' ? '#fff0a8' : '#ffd37a'} />}
        {grey && <rect x="50" y="34" width="100" height="112" fill={dark ? '#20234d' : '#8fa3b8'} opacity=".5" />}
        {grey && <g fill={dark ? '#4a4d84' : '#f1f4f7'} opacity=".9"><path className="room-cloud" d="M52,72 a10,10 0 0 1 14,-10 a14,14 0 0 1 26,2 a9,9 0 0 1 6,16 H56 a8,8 0 0 1 -4,-8Z" /><path className="room-cloud baby-late" d="M104,58 a8,8 0 0 1 11,-8 a11,11 0 0 1 20,2 a7,7 0 0 1 5,12 H108 a6,6 0 0 1 -4,-6Z" /></g>}
        <path d="M40,134 Q70,108 100,128 Q130,110 160,132 V160 H40Z" fill={inLight({ spring: '#8fca86', summer: '#79b98b', autumn: '#c9a35c', winter: '#eef3f8' }[season], light)} />
        {/* One tree on the hill, keeping time */}
        <g transform="translate(131 128)"><path d="M0,0 V-22 M0,-12 L-7,-20 M0,-14 L7,-22" stroke={inLight('#7a5238', light)} strokeWidth="3.4" strokeLinecap="round" />{season !== 'winter' && <g fill={inLight({ spring: '#f6b6c6', summer: '#5fa277', autumn: '#dc8038' }[season], light)}><circle cx="-7" cy="-24" r="8" /><circle cx="7" cy="-25" r="8" /><circle cx="0" cy="-32" r="8.500" /></g>}</g>
        {(weather === 'snow' || (weather === 'clear' && (season === 'autumn' || season === 'spring'))) && <rect className="room-fall" x="40" y="-120" width="150" height="290" fill={`url(#${id}fall)`} />}
        {weather === 'rain' && <rect className="room-rain" x="40" y="-60" width="150" height="230" fill={`url(#${id}rain)`} />}
        {cat && (
          <g transform="translate(-18 0)" className={catLooking ? 'room-cat room-cat--looking' : 'room-cat'}>
            <path d="M74,150 Q66,112 82,104 L80,91 L89,98 Q94,96 99,98 L108,91 L106,104 Q122,112 114,150Z" fill={dark ? '#0f1030' : '#4b3a4f'} />
            <path className="room-tail" d="M112,146 Q134,142 128,120" stroke={dark ? '#0f1030' : '#4b3a4f'} strokeWidth="7" strokeLinecap="round" fill="none" style={{ transformOrigin: '112px 146px' }} />
            <g className="room-cat-eyes" fill="#ffd970" style={{ transformOrigin: '94px 109px' }}><ellipse cx="88" cy="109" rx="3.6" ry="4.2" /><ellipse cx="100" cy="109" rx="3.6" ry="4.2" /></g>
            <g fill="#1a1230"><ellipse cx="88" cy="109" rx="1.1" ry="3.4" /><ellipse cx="100" cy="109" rx="1.1" ry="3.4" /></g>
          </g>
        )}
      </g>
      <path d="M100,34 V146 M50,92 H150" stroke={c.frame} strokeWidth="5" />
      <path d="M34,20 Q62,70 36,158 H22 V20Z M166,20 Q138,70 164,158 H178 V20Z" fill={c.curtain} />
      <path d="M12,20 H188" stroke={c.frame} strokeWidth="6" strokeLinecap="round" />

      {/* The windowsill, and what came home from the walks */}
      {sill.length > 0 && <g><rect x="38" y="152" width="124" height="8" rx="3" fill={c.frame} />{sill.slice(0, 4).map((s, i) => <g key={s} transform={`translate(${56 + i * 29} 152) scale(.25)`}><rect x="-46" y="-9" width="92" height="9" rx="4" fill="#b9814f" /><g transform="translate(0 -8)"><SightArt id={s} /></g></g>)}</g>}

      {room.hang !== 'none' && (
        <g className="room-hang" style={{ transformOrigin: '189px -40px' }}><g transform="translate(189 0)">
          {room.hang === 'stars' ? <><path d="M-16,-60 V34 M0,-60 V66 M16,-60 V20" stroke={c.frame} strokeWidth="1.6" /><path d="M-13,32 a10,10 0 1 0 5,16 a8.500,8.500 0 0 1 -5,-16Z" fill="#ffe08a" />{[[0, 72, 1], [16, 27, 0.8]].map(([x, y, k]) => <path key={x} transform={`translate(${x} ${y}) scale(${k})`} d="M0,-9 l3,6 6,1 -4.500,4.500 1,6.500 -5.500,-3 -5.500,3 1,-6.500 -4.500,-4.500 6,-1Z" fill="#fff6e6" />)}</>
            : room.hang === 'balloon' ? <><path d="M0,-60 V22" stroke={c.frame} strokeWidth="1.6" /><path d="M0,20 c21,0 23,28 5,42 h-10 c-18,-14 -16,-42 5,-42Z" fill="#d9634b" /><path d="M0,20 c9,0 10,28 3,42 h-6 c-7,-14 -6,-42 3,-42Z" fill="#f7c255" /><path d="M-5,62 l1,8 M5,62 l-1,8" stroke={c.frame} strokeWidth="1.4" /><rect x="-6" y="70" width="12" height="9" rx="2" fill="#8b5a3c" /></>
              : <><path d="M-13,-60 V30 M4,-60 V58 M17,-60 V14" stroke={c.frame} strokeWidth="1.6" />{([[-13, 36, '#7db7e8'], [4, 64, '#ee8fa5'], [17, 20, '#f7c255']] as const).map(([x, y, f]) => <g key={x} transform={`translate(${x} ${y})`}><path d="M-13,0 Q-4,-8 6,-2 L12,-6 L9,3 Q0,9 -13,0Z" fill={f} /><path d="M-3,0 l4,-12 l6,10Z" fill="#fff6e6" /></g>)}</>}
        </g></g>
      )}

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

      {/* Music box on its own little shelf: a star turns on top while it plays */}
      <g transform="translate(-34 -58)">
        <rect x="246" y="216" width="82" height="7" rx="2" fill={c.frame} /><path d="M258,223 v9 M316,223 v9" stroke={c.frame} strokeWidth="5" strokeLinecap="round" />
        <path d="M258,216 v-26 q0,-5 5,-5 h42 q5,0 5,5 v26Z" fill="#c98a5a" /><path d="M258,200 h52" stroke="#a97247" strokeWidth="3" />
        <rect x="277" y="178" width="14" height="8" rx="2" fill="#f7c255" />
        <g className={musicBox ? 'room-turn' : undefined} style={{ transformOrigin: '284px 166px' }}><path d="M284,153 l4,8 9,1 -6,6 2,9 -9,-4 -9,4 2,-9 -6,-6 9,-1Z" fill="#ffe08a" /></g>
        <path d="M310,204 h9 v-7" stroke="#f7c255" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        {musicBox && <g fill={dark ? '#ffe08a' : '#fffaf0'}><path className="room-note" d="M256,164 v-16 l10,-3 v14 a4,3.4 0 1 1 -2.6,-3 v-7 l-4.8,1.5 v12 a4,3.4 0 1 1 -2.6,1.5Z" /><path className="room-note baby-late" d="M306,158 v-15 a4,3.4 0 1 0 2.6,-1 v-6 q6,2 5,8 q5,-9 -7.6,-15 v29Z" /></g>}
      </g>
      {dark && !lamp && <rect x="-1200" y="-900" width="2800" height="2200" fill="#120d28" opacity=".5" />}

      {/* Rug, and the cot when it's time to sleep. The cot stays bare. */}
      <ellipse cx="200" cy="322" rx="176" ry="92" fill={c.rug2} />
      <ellipse cx="200" cy="322" rx="160" ry="80" fill={c.rug} />
      {!inCot && pose === 'lie' && (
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
      {!held && sibling && siblingUp(hour) && <g transform={`translate(${inCot ? 36 : 38} 306) scale(.88)`}><ToddlerFigure look={sibling.look} waving={siblingWaving} /></g>}
      {!inCot && !held && stage !== 'newborn' && <g><circle cx="66" cy="352" r="17" fill="#ee8fa5" /><path d="M50,346 Q66,336 82,346" stroke="#fff6e6" strokeWidth="4" fill="none" /></g>}
      {!inCot && !held && stage !== 'newborn' && stage !== 'social_infant' && <g><rect x="312" y="338" width="30" height="30" rx="5" fill="#7db7e8" /><rect x="326" y="312" width="27" height="27" rx="5" fill="#f7c255" /></g>}

      {!held && toy && <g transform={inCot ? 'translate(352 330) scale(.8)' : 'translate(364 280) scale(.8)'}><ToyArt kind={toy} /></g>}

      {held && (
        <g className="room-fade">
          {/* Looking down at the baby in your arms: the jumper fills the view */}
          <defs><pattern id={`${id}knit`} width="16" height="20" patternUnits="userSpaceOnUse"><rect width="16" height="20" fill={jumper.base} /><path d="M1,3 L8,10 L15,3 M1,13 L8,20 L15,13" stroke={jumper.rib} strokeWidth="3" fill="none" /></pattern></defs>
          <rect x="-1200" y="-900" width="2800" height="2200" fill={`url(#${id}knit)`} />
        </g>
      )}

      <g className={held ? (handRocked ? 'room-sway' : 'room-rock') : moment === 'observe' ? 'room-lean-in' : undefined} style={{ transformOrigin: held ? '200px 520px' : '200px 260px' }}>
        {!babyAway && <g transform={held ? 'translate(200 232) rotate(-7) scale(1.75)' : moment === 'tummy_time' ? 'translate(200 316) scale(1.02)' : `translate(${place.x} ${place.y}) scale(${place.scale})`}>
          {moment === 'tummy_time'
            ? <TummyFigure look={look} stage={stage} />
            : <BabyFigure look={look} mood={inCot && !asleep ? 'drowsy' : mood} stage={stage} cues={cues} feeding={eating} bundled={held} pose={pose} touch={moment ? null : touch} />}
        </g>}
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
