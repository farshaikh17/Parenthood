/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BabyAppearance, BabyMood, DevelopmentalStage } from '../types';
import { BabyFigure, TummyFigure } from './BabyFigure';
import { Cues } from './cues';

type Pose = { bg: string; floor: string; mood: BabyMood; stage: DevelopmentalStage; cues?: Partial<Cues>; close?: boolean; tummy?: boolean; prop?: 'bottle' | 'moon' | 'nappy' | 'star' | 'spoon' | 'seven' | 'rattle' | 'notes' };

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
};
const NONE: Cues = { rooting: false, lipSmacking: false, kneesUp: false, heavyNappy: false, rubbingEyes: false, snuffly: false };

const Prop: React.FC<{ kind: NonNullable<Pose['prop']> }> = ({ kind }) => {
  switch (kind) {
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
  return (
    <svg ref={svgRef} viewBox="0 0 200 200" aria-hidden="true" {...rest}>
      <rect width="200" height="200" fill={p.bg} />
      <ellipse cx="100" cy="172" rx="150" ry="72" fill={p.floor} />
      <g transform={p.tummy ? 'translate(100 124) scale(.95)' : p.close ? 'translate(100 176) scale(1.5)' : 'translate(100 112) scale(.78)'}>
        {p.tummy ? <TummyFigure look={look} stage={p.stage} still /> : <BabyFigure look={look} mood={p.mood} stage={p.stage} cues={{ ...NONE, ...p.cues }} still />}
      </g>
      {p.prop && <Prop kind={p.prop} />}
    </svg>
  );
};
