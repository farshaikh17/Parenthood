/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BabyAppearance, BabyMood, DevelopmentalStage } from '../types';
import { HAIR_COLOURS, OUTFITS, SKIN_TONES } from './appearance';
import { Cues } from './cues';
import { Touch } from './touch';

const NO_CUES: Cues = { rooting: false, lipSmacking: false, kneesUp: false, heavyNappy: false, rubbingEyes: false, snuffly: false };
const INK = '#3a2436';

interface BabyFigureProps {
  look: BabyAppearance;
  mood: BabyMood;
  stage: DevelopmentalStage;
  cues?: Cues;
  feeding?: boolean;
  still?: boolean;
  /** Wrapped in a blanket in someone's arms: head and chest only. */
  bundled?: boolean;
  /** The player's last touch, while the baby is still answering it. */
  touch?: Touch | null;
  pose?: Pose;
  /** An expression that overrides the mood, for games. */
  face?: Face | null;
}

export type Pose = 'lie' | 'sit' | 'stand';
export type Face = 'smile' | 'tongue' | 'ooh' | 'away';
/** How a baby of this age spends their time awake on the mat. */
export const poseFor = (stage: DevelopmentalStage, mood: BabyMood): Pose =>
  stage === 'mover' && mood === 'playful' ? 'stand' : stage === 'mover' || stage === 'sitter' ? 'sit' : 'lie';

export const sizeAt = (stage: DevelopmentalStage) => (stage === 'newborn' ? 0.88 : stage === 'social_infant' ? 0.95 : stage === 'infant_4_6mo' ? 1.01 : stage === 'sitter' ? 1.05 : 1.09);

/**
 * The baby, lying on their back and seen from above. Origin is the chest.
 * Roughly 150 wide and 220 tall before scaling.
 */
export const BabyFigure: React.FC<BabyFigureProps> = ({ look, mood, stage, cues = NO_CUES, feeding = false, still = false, bundled = false, touch = null, pose = 'lie', face = null }) => {
  const skin = SKIN_TONES[look.skin], hair = HAIR_COLOURS[look.hairColour].fill, suit = OUTFITS[look.outfit];
  const asleep = mood === 'sleeping_deep' || mood === 'sleeping_light';
  const crying = !feeding && (mood === 'active_crying' || mood === 'inconsolable');
  const fussy = !feeding && mood === 'fussy';
  const happy = mood === 'playful' && !feeding;
  const drowsy = mood === 'drowsy' || cues.rubbingEyes;
  const older = stage !== 'newborn';
  const teeth = stage === 'mover' ? 4 : stage === 'sitter' ? 1 : 0;
  const upright = pose !== 'lie' && !asleep && !bundled;
  const size = sizeAt(stage);
  const touched = (zone: Touch['zone'], cls: string) => (touch?.zone === zone && !still ? cls : undefined);
  const a = (name: string) => (still ? undefined : name);

  const arm = (side: 1 | -1, d: string, hand: [number, number], cls?: string, overFace = false) => (
    <g className={a(cls ?? '')} style={{ transformOrigin: `${side * 26}px 10px` }}>
      {overFace && <><path d={d} fill="none" stroke={skin.shade} strokeWidth="20" strokeLinecap="round" /><circle cx={hand[0]} cy={hand[1]} r="12.5" fill={skin.shade} /></>}
      <path d={d} fill="none" stroke={skin.base} strokeWidth="16" strokeLinecap="round" />
      <path d={d} fill="none" stroke={suit.base} strokeWidth="19" strokeLinecap="round" pathLength="100" strokeDasharray="42 100" />
      <circle cx={hand[0]} cy={hand[1]} r="9.5" fill={skin.base} />
    </g>
  );
  const flip = (d: string) => d.replace(/(-?[\d.]+),(-?[\d.]+)/g, (_, x, y) => `${-Number(x)},${y}`);
  const REST = 'M-26,10 Q-50,18 -56,38', UP = 'M-26,8 Q-56,2 -58,-24', WIDE = 'M-26,8 Q-58,14 -68,-4';
  const MOUTH = 'M-26,12 Q-54,12 -22,-14', EYE = 'M-26,10 Q-62,2 -34,-36';

  // Which arm shape says what: a fist at the mouth is hunger, a fist at the eye is tiredness
  const leftToMouth = cues.rooting && !feeding;
  const rightToEye = drowsy && !asleep && !feeding;
  const wave = crying ? 'baby-flail' : happy ? 'baby-wave' : fussy ? 'baby-squirm' : undefined;

  const leg = (side: 1 | -1) => {
    const up = cues.kneesUp && !asleep;
    // Lying down: hips open, knees out, feet turned in
    const base = up ? 'M-16,58 Q-58,40 -36,72' : 'M-16,62 Q-66,66 -34,97';
    const foot = up ? [-31, 78] : [-27, 101];
    const d = side === -1 ? base : flip(base);
    return (
      <g className={a(up ? 'baby-tense' : crying || happy ? (side === 1 ? 'baby-kick' : 'baby-kick baby-late') : '')} style={{ transformOrigin: `${side * 15}px 62px` }}>
        <path d={d} fill="none" stroke={skin.base} strokeWidth="20" strokeLinecap="round" />
        <ellipse cx={side * -foot[0]} cy={foot[1]} rx="10" ry="13" fill={skin.base} transform={`rotate(${side * 42} ${side * -foot[0]} ${foot[1]})`} />
        <path d={d} fill="none" stroke={skin.shade} strokeWidth="1.8" strokeDasharray="0 46 9 200" pathLength="100" transform={`translate(${side * -3} -5)`} strokeLinecap="round" />
      </g>
    );
  };

  // Sitting: legs out in front, soles towards us. Standing: weight on both feet, arms out for balance.
  const uprightLeg = (side: 1 | -1) => {
    const d = pose === 'sit' ? 'M-20,56 Q-60,54 -52,82' : 'M-14,60 Q-21,80 -18,100', foot = pose === 'sit' ? [-50, 91] : [-22, 108];
    return (
      <g className={a((crying || happy) && pose === 'sit' ? (side === 1 ? 'baby-kick' : 'baby-kick baby-late') : '')} style={{ transformOrigin: `${side * 18}px 58px` }}>
        <path d={side === -1 ? d : flip(d)} fill="none" stroke={skin.shade} strokeWidth="23" strokeLinecap="round" /><path d={side === -1 ? d : flip(d)} fill="none" stroke={skin.base} strokeWidth="20" strokeLinecap="round" />
        {pose === 'sit'
          ? <><ellipse cx={side * -foot[0]} cy={foot[1]} rx="12.5" ry="16" fill={skin.base} stroke={skin.shade} strokeWidth="1.8" />{[-7, -2.5, 2, 6.5].map((x, i) => <circle key={x} cx={side * -foot[0] + x} cy={foot[1] - 14 + Math.abs(i - 1.2) * 1.6} r="3" fill={skin.base} stroke={skin.shade} strokeWidth="1.2" />)}</>
          : <ellipse cx={side * -foot[0]} cy={foot[1]} rx="15" ry="8.5" fill={skin.base} />}
      </g>
    );
  };

  return (
    <g transform={`scale(${size})`}>
      {upright && <ellipse cx="0" cy={pose === 'sit' ? 98 : 114} rx={pose === 'sit' ? 76 : 52} ry="13" fill="#3a2436" opacity=".16" />}
      <g key={touch?.key} className={touch?.zone === 'tummy' ? 'touch-press' : touch?.zone === 'foot' && touch.reaction === 'kick' && happy ? 'touch-wriggle' : undefined} style={{ transformOrigin: '0px 40px' }}>
      <g className={a(pose === 'stand' && upright ? 'baby-wobble' : asleep ? 'baby-breathe-slow' : crying ? 'baby-sob' : 'baby-breathe')} style={{ transformOrigin: pose === 'stand' ? '0px 110px' : '0px 60px' }}>
        {bundled ? (
          <path d="M-34,-8 Q0,-22 34,-8 Q58,34 40,104 Q0,132 -40,104 Q-58,34 -34,-8Z" fill={suit.base} />
        ) : asleep ? (
          <>
            {arm(-1, UP, [-58, -29])}
            {arm(1, flip(UP), [58, -29])}
            {/* A fitted baby sleeping bag: nothing loose in the cot */}
            <path d="M-29,0 Q-34,-4 -24,-6 L24,-6 Q34,-4 29,0 Q36,40 44,84 Q46,116 0,118 Q-46,116 -44,84 Q-36,40 -29,0Z" fill={suit.base} />
            <path d="M0,-2 V112" stroke={suit.shade} strokeWidth="2.5" strokeDasharray="5 4" />
            <path d="M-43,88 Q0,104 43,88 Q46,116 0,118 Q-46,116 -43,88Z" fill={suit.shade} opacity=".45" />
          </>
        ) : (
          <>
            {!upright && <>{leg(-1)}<g className={touched('foot', 'touch-kick')} style={{ transformOrigin: '15px 62px' }}>{leg(1)}</g></>}
            {pose === 'stand' && upright && <>{uprightLeg(-1)}{uprightLeg(1)}</>}
            {/* Nappy: swells and sags when it's heavy */}
            <path d={cues.heavyNappy ? 'M-31,50 Q0,40 31,50 Q40,84 16,92 Q0,98 -16,92 Q-40,84 -31,50Z' : 'M-28,50 Q0,42 28,50 Q31,72 13,77 Q0,80 -13,77 Q-31,72 -28,50Z'} fill="#fffaf2" />
            {cues.heavyNappy && <path d="M-18,82 Q0,90 18,82" stroke="#d9c58e" strokeWidth="5" fill="none" strokeLinecap="round" opacity=".8" />}
            {!leftToMouth && arm(-1, crying ? WIDE : happy ? UP : REST, crying ? [-69, -8] : happy ? [-58, -29] : [-57, 43], wave)}
            {!rightToEye && arm(1, flip(crying ? WIDE : happy ? UP : REST), crying ? [69, -8] : happy ? [58, -29] : [57, 43], wave && `${wave} baby-late`)}
            <path d="M-27,2 Q-30,-6 -16,-7 L16,-7 Q30,-6 27,2 Q36,30 31,54 Q24,64 0,64 Q-24,64 -31,54 Q-36,30 -27,2Z" fill={suit.base} />
            <path d="M-31,53 Q0,68 31,53" stroke={suit.shade} strokeWidth="3" fill="none" />
            <circle cx="0" cy="18" r="2.6" fill={suit.shade} /><circle cx="0" cy="34" r="2.6" fill={suit.shade} />
            {pose === 'sit' && upright && <>{uprightLeg(-1)}<g className={touched('foot', 'touch-kick')} style={{ transformOrigin: '18px 58px' }}>{uprightLeg(1)}</g></>}
          </>
        )}

        <g className={touched('cheek', touch?.reaction === 'turn' ? 'touch-turn' : 'touch-nuzzle')} style={{ transformOrigin: '0px -6px' }}>
        <g className={a(cues.rooting && !crying && !feeding ? 'baby-root' : asleep ? '' : crying ? 'baby-shake' : 'baby-look')} style={{ transformOrigin: '0px -6px' }}>
          <Head {...{ skin, hair, look, asleep, crying, fussy, happy, drowsy, older, mood, cues, feeding, still, teeth, face }} />
        </g>
        </g>

        {bundled && <path d="M-46,14 Q-6,4 44,56 Q56,34 40,-4 Q0,18 -40,-4 Q-46,4 -46,14Z" fill={suit.shade} opacity=".5" />}
        {leftToMouth && !bundled && arm(-1, MOUTH, [-17, -15], 'baby-suck', true)}
        {rightToEye && !bundled && arm(1, flip(EYE), [27, -38], 'baby-rub', true)}
      </g>
      </g>
    </g>
  );
};

/** Awake on their front, propped on forearms, head up. */
export const TummyFigure: React.FC<{ look: BabyAppearance; stage: DevelopmentalStage; still?: boolean }> = ({ look, stage, still = false }) => {
  const skin = SKIN_TONES[look.skin], suit = OUTFITS[look.outfit];
  return (
    <g>
      {/* Feet furthest away, head nearest */}
      <path d="M-16,-88 Q-46,-108 -26,-132 M16,-88 Q46,-108 26,-132" fill="none" stroke={skin.base} strokeWidth="19" strokeLinecap="round" />
      <path d="M-34,-66 Q-40,-108 0,-110 Q40,-108 34,-66Z" fill="#fffaf2" />
      <path d="M-35,-76 Q0,-90 35,-76 Q46,-20 40,18 H-40 Q-46,-20 -35,-76Z" fill={suit.base} />
      <path d="M-35,-75 Q0,-89 35,-75" stroke={suit.shade} strokeWidth="3" fill="none" />
      <path d="M-34,8 Q-72,24 -44,52 M34,8 Q72,24 44,52" fill="none" stroke={suit.base} strokeWidth="19" strokeLinecap="round" />
      <circle cx="-38" cy="56" r="10.5" fill={skin.base} /><circle cx="38" cy="56" r="10.5" fill={skin.base} />
      <g className={still ? undefined : 'baby-look'} style={{ transformOrigin: '0px 30px' }}>
        <g transform="translate(0 50) scale(.94)">
          <Head skin={skin} hair={HAIR_COLOURS[look.hairColour].fill} look={look} mood="quiet_alert" cues={NO_CUES} asleep={false} crying={false} fussy={false} happy={stage !== 'newborn'} drowsy={false} older={stage !== 'newborn'} feeding={false} still={still} />
        </g>
      </g>
    </g>
  );
};

/** An older child of about two and a half. Stands on y=0, about 160 tall. */
export const ToddlerFigure: React.FC<{ look: BabyAppearance; waving?: boolean }> = ({ look, waving = false }) => {
  const skin = SKIN_TONES[look.skin], suit = OUTFITS[look.outfit];
  return (
    <g>
      <ellipse cx="0" cy="0" rx="42" ry="9" fill={INK} opacity=".16" />
      <path d="M-12,-34 V-8 M12,-34 V-8" stroke="#4d5a86" strokeWidth="19" strokeLinecap="round" />
      <path d="M-24,0 q0,-13 13,-12 h9 v12Z M24,0 q0,-13 -13,-12 h-9 v12Z" fill="#d9634b" />
      <g className="baby-breathe" style={{ transformOrigin: '0px -30px' }}>
        <path d="M-22,-74 Q-36,-58 -33,-40" stroke={skin.base} strokeWidth="13" strokeLinecap="round" fill="none" /><path d="M-22,-74 Q-31,-64 -33,-54" stroke={suit.base} strokeWidth="16" strokeLinecap="round" fill="none" />
        {waving
          ? <g className="baby-wave" style={{ transformOrigin: '22px -74px' }}><path d="M22,-74 Q44,-78 50,-104" stroke={skin.base} strokeWidth="13" strokeLinecap="round" fill="none" /><path d="M22,-74 Q34,-75 41,-83" stroke={suit.base} strokeWidth="16" strokeLinecap="round" fill="none" /></g>
          : <><path d="M22,-74 Q36,-58 33,-40" stroke={skin.base} strokeWidth="13" strokeLinecap="round" fill="none" /><path d="M22,-74 Q31,-64 33,-54" stroke={suit.base} strokeWidth="16" strokeLinecap="round" fill="none" /></>}
        <path d="M-22,-82 H22 Q29,-60 25,-30 Q0,-22 -25,-30 Q-29,-60 -22,-82Z" fill={suit.base} />
        <path d="M-16,-60 H16 V-36 Q25,-34 25,-30 Q0,-22 -25,-30 Q-25,-34 -16,-36Z M-15,-82 V-58 M15,-82 V-58" fill="#4d5a86" stroke="#4d5a86" strokeWidth="6" strokeLinejoin="round" />
        <g transform="translate(0 -78) scale(.8)"><Head skin={skin} hair={HAIR_COLOURS[look.hairColour].fill} look={look} mood="playful" cues={NO_CUES} asleep={false} crying={false} fussy={false} happy drowsy={false} older feeding={false} still={false} teeth={4} face={waving ? null : 'smile'} />
          {/* Two years of hair */}
          {look.hair !== 'curls' && <path d="M-52,-40 Q-60,-98 0,-101 Q60,-98 52,-40 Q48,-62 34,-74 Q4,-66 -20,-80 Q-46,-70 -52,-40Z" fill={HAIR_COLOURS[look.hairColour].fill} />}
        </g>
      </g>
    </g>
  );
};

/** Two at the bottom come first, usually. */
const Teeth: React.FC<{ n: number }> = ({ n }) => <g fill="#fffdf6"><rect x={n === 1 ? -2.5 : -5} y="-9.5" width="4.8" height="4.6" rx="1.4" />{n > 1 && <><rect x="0.4" y="-9.5" width="4.8" height="4.6" rx="1.4" /><rect x="-5" y="-18.2" width="4.8" height="4.6" rx="1.4" /><rect x="0.4" y="-18.2" width="4.8" height="4.6" rx="1.4" /></>}</g>;

const Head: React.FC<{
  skin: (typeof SKIN_TONES)[keyof typeof SKIN_TONES]; hair: string; look: BabyAppearance; mood: BabyMood; cues: Cues;
  asleep: boolean; crying: boolean; fussy: boolean; happy: boolean; drowsy: boolean; older: boolean; feeding: boolean; still: boolean; teeth?: number; face?: Face | null;
}> = ({ skin, hair, look, asleep, crying, fussy, happy, drowsy, older, mood, cues, feeding, still, teeth = 0, face = null }) => {
  const eyeY = -42, ex = 19;
  const line = { fill: 'none', stroke: INK, strokeWidth: 3.4, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  const red = crying ? 0.75 : fussy ? 0.5 : 0.32;
  return (
    <g>
      <circle cx="-49" cy="-40" r="9" fill={skin.shade} /><circle cx="49" cy="-40" r="9" fill={skin.shade} />
      {look.hair === 'fringe' && <path d="M-50,-46 Q-54,-96 0,-98 Q54,-96 50,-46Z" fill={hair} />}
      <path d="M0,-93 C36,-93 51,-70 51,-45 C51,-16 30,-2 0,-2 C-30,-2 -51,-16 -51,-45 C-51,-70 -36,-93 0,-93Z" fill={skin.base} />
      {crying && <path d="M0,-93 C36,-93 51,-70 51,-45 C51,-16 30,-2 0,-2 C-30,-2 -51,-16 -51,-45 C-51,-70 -36,-93 0,-93Z" fill={skin.blush} opacity=".28" />}

      {look.hair === 'fuzz' && <path d="M-34,-80 Q0,-101 34,-80 Q0,-88 -34,-80Z" fill={hair} opacity={older ? 0.95 : 0.7} />}
      {look.hair === 'tuft' && <path d={`M-20,-88 Q-4,-98 0,-90 Q-6,-112 14,-${older ? 114 : 108} Q8,-100 18,-88 Q0,-94 -20,-88Z`} fill={hair} />}
      {look.hair === 'curls' && <g fill={hair}>{[[-32, -78, 9], [-18, -88, 11], [0, -92, 12], [18, -88, 11], [32, -78, 9], ...(older ? [[-42, -64, 8], [42, -64, 8]] : [])].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} />)}</g>}
      {look.hair === 'fringe' && <path d="M-46,-62 Q-34,-94 0,-94 Q34,-94 46,-62 Q30,-80 14,-72 Q4,-82 -8,-72 Q-26,-82 -46,-62Z" fill={hair} />}

      <ellipse cx="-31" cy="-27" rx="9.5" ry="6.5" fill={skin.blush} opacity={red} />
      <ellipse cx="31" cy="-27" rx="9.5" ry="6.5" fill={skin.blush} opacity={red} />

      {/* Eyes */}
      {asleep || (feeding && drowsy) ? (
        <><path d={`M${-ex - 8},${eyeY} q8,7 16,0`} {...line} /><path d={`M${ex - 8},${eyeY} q8,7 16,0`} {...line} /></>
      ) : crying ? (
        <><path d={`M${-ex - 9},${eyeY - 5} l14,6 l-14,5`} {...line} /><path d={`M${ex + 9},${eyeY - 5} l-14,6 l14,5`} {...line} /></>
      ) : (
        <g className={still ? undefined : 'baby-blink'} style={{ transformOrigin: `0px ${eyeY}px` }}>
          {[-ex, ex].map(x => (
            <g key={x}>
              {/* The eyes drift after the player's finger: slowly in a newborn, quickly later on */}
              <g className={still ? undefined : older ? 'baby-gaze' : 'baby-gaze baby-gaze--slow'}>
                <circle cx={x} cy={eyeY} r="7.6" fill={INK} />
                <circle cx={x + 2.6} cy={eyeY - 2.8} r="2.5" fill="#fff" />
                <circle cx={x - 2.4} cy={eyeY + 2.8} r="1.2" fill="#fff" opacity=".7" />
              </g>
              {drowsy && <path d={`M${x - 11},${eyeY + 1} V${eyeY - 11} H${x + 11} V${eyeY + 1}Z`} fill={skin.base} />}
              {drowsy && <path d={`M${x - 8},${eyeY + 1} H${x + 8}`} {...line} />}
            </g>
          ))}
        </g>
      )}

      {/* Brows */}
      {(crying || fussy) && <><path d={`M${-ex - 8},${eyeY - 14} l14,-6`} {...line} strokeWidth="2.8" /><path d={`M${ex + 8},${eyeY - 14} l-14,-6`} {...line} strokeWidth="2.8" /></>}
      {!crying && !fussy && !asleep && <><path d={`M${-ex - 6},${eyeY - 16} q6,-3 12,0`} {...line} strokeWidth="2.2" opacity=".55" /><path d={`M${ex - 6},${eyeY - 16} q6,-3 12,0`} {...line} strokeWidth="2.2" opacity=".55" /></>}

      <path d="M-3.5,-29 q3.5,3.5 7,0" {...line} stroke={cues.snuffly ? '#c8473f' : skin.shade} strokeWidth="3" />
      {cues.snuffly && <circle cx="0" cy="-30" r="6" fill="#d9554c" opacity=".35" />}

      {/* Mouth */}
      {face === 'tongue' ? <><path d="M-13,-19 Q0,-14 13,-19 Q10,-8 0,-8 Q-10,-8 -13,-19Z" fill="#8d3042" /><path d="M-6,-13 h12 v8 a6,6 0 0 1 -12,0Z" fill="#f08c9b" /></>
        : face === 'ooh' ? <ellipse cx="0" cy="-13" rx="6.5" ry="8" fill="#8d3042" />
        : face === 'smile' ? <><path d="M-14,-20 Q0,-15 14,-20 Q12,-4 0,-4 Q-12,-4 -14,-20Z" fill="#8d3042" />{teeth > 0 && <Teeth n={teeth} />}</>
        : face === 'away' ? <path d="M-5,-14 h10" {...line} strokeWidth="3" />
        : feeding ? <circle cx="0" cy="-15" r="5" fill="#8d3042" />
        : crying ? <g className={still ? undefined : 'baby-wail'} style={{ transformOrigin: '0px -16px' }}><path d="M-15,-20 Q0,-27 15,-20 Q15,-4 0,-4 Q-15,-4 -15,-20Z" fill="#7c2438" /><path d="M-9,-8 Q0,-14 9,-8 Q0,-3 -9,-8Z" fill="#e8798a" /></g>
        : cues.rooting ? <ellipse cx="-3" cy="-15" rx="6" ry="6.5" fill="#8d3042" />
        : asleep ? <path d="M-4,-15 q4,3 8,0" {...line} strokeWidth="2.8" />
        : fussy ? <path d="M-9,-12 q4.5,-6 9,-1 q4.5,-5 9,1" {...line} strokeWidth="3" />
        : happy && older ? <><path d="M-13,-20 Q0,-15 13,-20 Q11,-5 0,-5 Q-11,-5 -13,-20Z" fill="#8d3042" /><path d="M-7,-8 Q0,-12 7,-8 Q0,-4 -7,-8Z" fill="#f08c9b" />{teeth > 0 && <Teeth n={teeth} />}</>
        : happy ? <path d="M-8,-18 Q0,-9 8,-18" {...line} />
        : drowsy || mood === 'drowsy' ? <ellipse cx="0" cy="-14" rx="5" ry="6" fill="#8d3042" />
        : <path d="M-6,-16 q6,4 12,0" {...line} strokeWidth="3" />}

      {crying && <g fill="#a9dcf5"><path className={still ? undefined : 'baby-tear'} d="M-32,-34 q-5,8 0,11 q5,-3 0,-11Z" /><path className={still ? undefined : 'baby-tear baby-late'} d="M32,-34 q-5,8 0,11 q5,-3 0,-11Z" /></g>}
    </g>
  );
};
