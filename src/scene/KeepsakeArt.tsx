/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BabyAppearance, BabyMood, DevelopmentalStage } from '../types';
import { BabyFigure, TummyFigure } from './BabyFigure';
import { Cues } from './cues';

type Pose = { bg: string; floor: string; mood: BabyMood; stage: DevelopmentalStage; cues?: Partial<Cues>; close?: boolean; tummy?: boolean; pose?: 'sit' | 'stand'; prop?: 'pram' | 'talk' | 'dropped' | 'dash' | 'heart' | 'chair' | 'crumb' | 'bye' | 'word' | 'sofa' | 'cake' | 'steps' | 'bottle' | 'moon' | 'nappy' | 'star' | 'spoon' | 'seven' | 'rattle' | 'notes' };

const POSES: Record<string, Pose> = {
  first_feed: { bg: '#ffd98a', floor: '#f3bd5c', mood: 'quiet_alert', stage: 'newborn', prop: 'bottle' },
  first_change: { bg: '#bfe3cf', floor: '#97cbaf', mood: 'quiet_alert', stage: 'newborn', prop: 'nappy' },
  first_sleep: { bg: '#8f97d8', floor: '#737cc4', mood: 'sleeping_deep', stage: 'newborn', prop: 'star' },
  first_night: { bg: '#3f3f7d', floor: '#33336a', mood: 'fussy', stage: 'newborn', prop: 'moon' },
  one_week: { bg: '#f6a99a', floor: '#e98b7a', mood: 'quiet_alert', stage: 'newborn', prop: 'seven' },
  focus_faces: { bg: '#a9d4ef', floor: '#86bce0', mood: 'quiet_alert', stage: 'newborn', close: true },
  first_social_smile: { bg: '#ffc86b', floor: '#f5ac42', mood: 'playful', stage: 'social_infant', close: true },
  tummy_head_lift: { bg: '#9bd3bd', floor: '#77bb9f', mood: 'quiet_alert', stage: 'social_infant', tummy: true },
  cooing_sounds: { bg: '#f7b3c2', floor: '#e992a6', mood: 'playful', stage: 'social_infant', prop: 'notes' },
  hands_to_mouth: { bg: '#c3b4ea', floor: '#a795d8', mood: 'quiet_alert', stage: 'social_infant', cues: { rooting: true } },
  longer_night_stretch: { bg: '#4a4f97', floor: '#3b4083', mood: 'sleeping_deep', stage: 'social_infant', prop: 'moon' },
  entering_social_infant: { bg: '#a8dce0', floor: '#80c4ca', mood: 'playful', stage: 'social_infant' },
  entering_infant_4_6mo: { bg: '#f9c98f', floor: '#efad66', mood: 'playful', stage: 'infant_4_6mo' },
  rolls_over: { bg: '#b5dc9e', floor: '#95c77a', mood: 'playful', stage: 'infant_4_6mo', prop: 'rattle', tummy: true },
  first_solid_food: { bg: '#ffb787', floor: '#f59a60', mood: 'playful', stage: 'infant_4_6mo', prop: 'spoon', close: true },
  sleep_regression_4mo: { bg: '#5a5490', floor: '#4a457e', mood: 'fussy', stage: 'infant_4_6mo', prop: 'moon' },
  first_outing: { bg: '#a9d8f0', floor: '#8fc67f', mood: 'quiet_alert', stage: 'newborn', prop: 'pram' },
  first_tooth: { bg: '#ffc2b0', floor: '#f3a48e', mood: 'playful', stage: 'sitter', close: true },
  sits_up: { bg: '#bfe0a4', floor: '#9cc97d', mood: 'quiet_alert', stage: 'sitter', pose: 'sit' },
  babbles: { bg: '#f5b7d0', floor: '#e697b6', mood: 'playful', stage: 'sitter', pose: 'sit', prop: 'talk' },
  finds_hidden: { bg: '#a5d8d0', floor: '#7fc2b8', mood: 'quiet_alert', stage: 'sitter', pose: 'sit', prop: 'dropped' },
  crawls: { bg: '#ffd27a', floor: '#eeb14d', mood: 'playful', stage: 'sitter', tummy: true, prop: 'dash' },
  arms_up: { bg: '#b9b4ee', floor: '#9b94dc', mood: 'playful', stage: 'sitter', pose: 'sit', prop: 'heart' },
  pulls_up: { bg: '#f7b08a', floor: '#e8935f', mood: 'playful', stage: 'mover', pose: 'stand', prop: 'chair' },
  pincer: { bg: '#cfe3a0', floor: '#b0cb76', mood: 'quiet_alert', stage: 'mover', pose: 'sit', prop: 'crumb' },
  waves: { bg: '#9fcbf2', floor: '#7ab0e0', mood: 'playful', stage: 'mover', pose: 'stand', prop: 'bye' },
  first_word: { bg: '#ffb6a6', floor: '#f2937f', mood: 'playful', stage: 'mover', pose: 'sit', prop: 'word' },
  cruises: { bg: '#a8dcc0', floor: '#83c5a0', mood: 'playful', stage: 'mover', pose: 'stand', prop: 'sofa' },
  first_birthday: { bg: '#f7a6b8', floor: '#e98aa0', mood: 'playful', stage: 'mover', pose: 'sit', prop: 'cake' },
  first_steps: { bg: '#ffd98a', floor: '#f3bd5c', mood: 'playful', stage: 'mover', pose: 'stand', prop: 'steps' },
};
const NONE: Cues = { rooting: false, lipSmacking: false, kneesUp: false, heavyNappy: false, rubbingEyes: false, snuffly: false };

const Prop: React.FC<{ kind: NonNullable<Pose['prop']> }> = ({ kind }) => {
  const say = (words: string, w: number) => <g><path d={`M${182 - w},24 h${w - 8} q10,0 10,10 v16 q0,10 -10,10 h${-(w - 34)} l-14,12 l2,-12 h${-6} q-10,0 -10,-10 v-16 q0,-10 10,-10Z`} fill="#fffdf6" /><text x={182 - w / 2 - 2} y="48" fontSize="17" fontWeight="700" fill="#3a2436" textAnchor="middle" fontFamily="'Grandstander Variable', sans-serif">{words}</text></g>;
  switch (kind) {
    case 'talk': return say('bababa', 84);
    case 'word': return say('Mama?', 76);
    case 'bye': return say('Bye!', 58);
    case 'pram': return <g transform="translate(152 146) scale(.95)"><path d="M-34,-6 h58 q0,30 -29,30 q-29,0 -29,-30Z" fill="#4a7fbd" /><path d="M-34,-6 a32,32 0 0 1 32,-32 v32Z" fill="#7db7e8" /><path d="M24,-6 l14,-22" stroke="#3a2436" strokeWidth="4" strokeLinecap="round" /><circle cx="-20" cy="32" r="8" fill="#3a2436" /><circle cx="12" cy="32" r="8" fill="#3a2436" /></g>;
    case 'dropped': return <g transform="translate(166 168) rotate(66)"><rect x="-3.5" y="0" width="7" height="34" rx="3.5" fill="#fff6e6" /><ellipse cx="0" cy="-7" rx="10" ry="13" fill="#fff6e6" /></g>;
    case 'dash': return <path d="M22,40 q14,-10 26,0 M14,58 q18,-12 32,0 M154,40 q14,-10 26,0" stroke="#fff6e6" strokeWidth="5" strokeLinecap="round" fill="none" />;
    case 'heart': return <path d="M164,34 c-8,-14 -28,-4 -20,12 q6,11 20,20 q14,-9 20,-20 c8,-16 -12,-26 -20,-12Z" fill="#fff6e6" />;
    case 'chair': return <g fill="#8b5a3c"><rect x="146" y="112" width="46" height="9" rx="3" /><rect x="150" y="119" width="7" height="58" /><rect x="182" y="70" width="8" height="108" rx="3" /></g>;
    case 'crumb': return <g><circle cx="154" cy="104" r="4" fill="#8b5a3c" /><path d="M148,92 l-5,-7 M155,90 v-9 M162,93 l6,-6" stroke="#fff6e6" strokeWidth="3.5" strokeLinecap="round" /></g>;
    case 'sofa': return <g><rect x="128" y="108" width="100" height="68" rx="14" fill="#4a7fbd" /><rect x="120" y="98" width="26" height="78" rx="13" fill="#3e70ac" /></g>;
    case 'steps': return <g fill="#fff6e6"><ellipse cx="30" cy="150" rx="6" ry="9" transform="rotate(60 30 150)" /><ellipse cx="46" cy="168" rx="6" ry="9" transform="rotate(60 46 168)" /><ellipse cx="66" cy="156" rx="6" ry="9" transform="rotate(60 66 156)" /></g>;
    case 'cake': return <g transform="translate(152 150)"><rect x="-30" y="0" width="60" height="28" rx="6" fill="#fff6e6" /><path d="M-30,8 q7,10 15,0 q7,10 15,0 q7,10 15,0 q7,10 15,0 v-4 q0,-6 -6,-6 h-48 q-6,0 -6,6Z" fill="#8d3042" /><rect x="-3" y="-22" width="6" height="20" rx="2" fill="#7db7e8" /><path d="M0,-40 q8,10 0,16 q-8,-6 0,-16Z" fill="#ffd34e" /></g>;
    case 'moon': return <g><path d="M158,26 a24,24 0 1 0 18,38 a20,20 0 0 1 -18,-38Z" fill="#ffe9ac" /><circle cx="36" cy="38" r="3" fill="#ffe9ac" /><circle cx="62" cy="22" r="2" fill="#ffe9ac" /><circle cx="26" cy="78" r="2" fill="#ffe9ac" /></g>;
    case 'star': return <g fill="#ffe9ac"><path d="M160,24 l5,12 13,1 -10,8 3,13 -11,-7 -11,7 3,-13 -10,-8 13,-1Z" /><circle cx="38" cy="34" r="3" /><circle cx="24" cy="66" r="2" /></g>;
    case 'bottle': return <g transform="translate(160 150) rotate(18)"><rect x="-13" y="-24" width="26" height="46" rx="8" fill="#fffaf2" /><rect x="-13" y="-6" width="26" height="28" rx="8" fill="#fff" /><rect x="-15" y="-32" width="30" height="10" rx="4" fill="#7db7e8" /><path d="M-7,-32 q7,-20 14,0Z" fill="#e8a06a" /></g>;
    case 'nappy': return <g transform="translate(160 158)"><rect x="-24" y="-12" width="48" height="13" rx="6" fill="#fffaf2" /><rect x="-24" y="2" width="48" height="13" rx="6" fill="#f1e7d8" /></g>;
    case 'seven': return <text x="164" y="58" fontSize="44" fontWeight="700" fill="#fff6e6" textAnchor="middle" fontFamily="'Grandstander Variable', sans-serif">7</text>;
    case 'rattle': return <g transform="translate(164 160) rotate(28)"><rect x="-4" y="0" width="8" height="28" rx="4" fill="#fff6e6" /><circle cx="0" cy="-10" r="15" fill="#ee8fa5" /><circle cx="0" cy="-10" r="6" fill="#fff6e6" /></g>;
    case 'notes': return <g stroke="#fff6e6" strokeWidth="4" strokeLinecap="round" fill="#fff6e6"><path d="M158,56 V32 l16,-5 V50" fill="none" /><circle cx="153" cy="57" r="4" /><circle cx="169" cy="51" r="4" /></g>;
    case 'spoon': return <g transform="translate(164 142) rotate(-32)"><rect x="-3.5" y="0" width="7" height="48" rx="3.5" fill="#fff6e6" /><ellipse cx="0" cy="-8" rx="11" ry="14" fill="#fff6e6" /><ellipse cx="0" cy="-9" rx="7" ry="9" fill="#e8762c" /></g>;
  }
};

/** One 200 by 200 picture. Has no animation, so it can also be drawn to an image for sharing. */
export const KeepsakeArt: React.FC<{ id: string; look: BabyAppearance; svgRef?: React.Ref<SVGSVGElement>; className?: string } & React.SVGProps<SVGSVGElement>> = ({ id, look, svgRef, ...rest }) => {
  const p = POSES[id] ?? POSES.focus_faces;
  // Make room for the words
  const talking = p.prop === 'talk' || p.prop === 'word' || p.prop === 'bye';
  return (
    <svg ref={svgRef} viewBox="0 0 200 200" aria-hidden="true" {...rest}>
      <rect width="200" height="200" fill={p.bg} />
      <ellipse cx="100" cy="172" rx="150" ry="72" fill={p.floor} />
      <g transform={p.tummy ? 'translate(100 124) scale(.95)' : p.close ? 'translate(100 176) scale(1.5)' : `translate(${talking ? 80 : 100} ${p.pose === 'stand' ? (talking ? 112 : 102) : talking ? 126 : 112}) scale(${p.pose === 'stand' ? .62 : talking ? .68 : .78})`}>
        {p.tummy ? <TummyFigure look={look} stage={p.stage} still /> : <BabyFigure look={look} mood={p.mood} stage={p.stage} cues={{ ...NONE, ...p.cues }} pose={p.pose} still />}
      </g>
      {p.prop && <Prop kind={p.prop} />}
    </svg>
  );
};
