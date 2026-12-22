/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { Baby, BabyMood, BabyState } from '../types';
import { getDevelopmentalAgeDays } from '../simulation/clock';
import { getDevelopmentalStage } from '../simulation/engine';
import { ensurePersonality } from '../simulation/personality';
import { appearanceOf, SKIN_TONES } from '../scene/appearance';
import { BabyFigure, Face } from '../scene/BabyFigure';
import { JUMPERS } from '../scene/Nursery';
import { SightArt } from '../scene/SightArt';
import { soundFx } from '../utils/audio';
import { FullScene } from './FullScene';
import { primaryButton } from './ui';

export type Game = 'faces' | 'peekaboo' | 'tower' | 'book';
export const GAMES: { id: Game; label: string; note: string; from: number }[] = [
  { id: 'faces', label: 'Pull faces', note: 'Copy each other. The oldest game.', from: 0 },
  { id: 'book', label: 'Read a book', note: 'A short one. It goes round and round.', from: 0 },
  { id: 'peekaboo', label: 'Peekaboo', note: "It's all in the pause.", from: 91 },
  { id: 'tower', label: 'Build a tower', note: 'You build. They have other plans.', from: 182 },
];

/** How many goes this baby enjoys right now. Going on past it is what tips fun into too much. */
export function patience(baby: Baby, s: BabyState): number {
  const p = ensurePersonality(baby);
  return Math.max(2, Math.round(4 + p.sociability * 4 - s.sleepiness / 22 - (s.hunger > 55 ? 2 : 0)));
}

const PAGES: { words: string; art: (look: React.ReactNode) => React.ReactNode; bg: string }[] = [
  { words: 'The moon is round.', bg: '#3b3a78', art: () => <circle r="34" fill="#ffeeb8" /> },
  { words: 'Your bowl is round.', bg: '#ffb787', art: () => <><ellipse cy="4" rx="44" ry="30" fill="#fffdf6" /><ellipse cy="0" rx="34" ry="20" fill="#e8762c" /></> },
  { words: 'The wheels of the bus are round.', bg: '#a9d4ef', art: () => <g transform="translate(0 32)"><SightArt id="bus" /></g> },
  { words: 'The cat is round, when it sleeps.', bg: '#e6cb9a', art: () => <><ellipse cy="8" rx="44" ry="30" fill="#4b3a4f" /><path d="M-40,14 Q0,50 40,12" stroke="#5f4b63" strokeWidth="13" fill="none" strokeLinecap="round" /><path d="M-28,-12 l-2,-15 l12,8 l12,-8 l0,16Z" fill="#4b3a4f" /><path d="M-24,-3 q4,3 8,0 M-11,-3 q4,3 8,0" stroke="#ffd970" strokeWidth="2.4" fill="none" /></> },
  { words: 'Your face is round.', bg: '#f7b3c2', art: baby => <g transform="translate(0 40) scale(.62)">{baby}</g> },
  { words: 'And round we go, back to the moon.', bg: '#59509a', art: () => <><circle cx="16" cy="-6" r="24" fill="#ffeeb8" /><path d="M-52,22 A56,50 0 0 1 -12,-38 M-12,-38 l-14,-2 M-12,-38 l-7,12" stroke="#fffdf6" strokeWidth="4.5" fill="none" strokeLinecap="round" /></> },
];
const CUPS = ['#d9634b', '#f7c255', '#84c597', '#7db7e8', '#ee8fa5', '#8f82c4'];

interface Props { baby: Baby; babyState: BabyState; game: Game; carer: number; onDone: (r: { game: Game; rounds: number; over: boolean }) => void }

/** Playing. The skill is noticing when they have had enough. */
export const PlayScene: React.FC<Props> = ({ baby, babyState, game, carer, onDone }) => {
  const look = appearanceOf(baby), skin = SKIN_TONES[look.skin], sleeve = JUMPERS[carer] ?? JUMPERS[0], n = baby.name;
  const stage = getDevelopmentalStage(getDevelopmentalAgeDays(baby)), small = stage === 'newborn';
  const [enough] = useState(() => patience(baby, babyState));
  const [rounds, setRounds] = useState(0);
  const [face, setFace] = useState<Face | null>(null);
  const [line, setLine] = useState(() => ({ faces: `${n} is watching your face. All of it.`, peekaboo: 'Hide behind your hands. Then wait. Then come back.', tower: 'Start with one cup.', book: '"Round." A board book, already a little chewed.' })[game]);
  const [hidden, setHidden] = useState(false);
  const hidAt = useRef(0);
  const [cups, setCups] = useState(0);
  const [falling, setFalling] = useState(false);
  const [page, setPage] = useState(0);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const later = (f: () => void, ms: number) => { window.clearTimeout(timer.current); timer.current = window.setTimeout(f, ms); };

  const tired = rounds >= enough, over = rounds >= enough + 2;
  const mood: BabyMood = over ? 'fussy' : tired ? 'quiet_alert' : rounds > 0 || !small ? 'playful' : 'quiet_alert';
  const shown: Face | null = over ? null : face ?? (tired ? 'away' : null);
  /** Counts a go, and says so when the baby has had enough. */
  const went = (words: string, laugh = false) => {
    const next = rounds + 1;
    setRounds(next);
    if (next >= enough + 2) { setLine(`${n} is grizzling. Too much, now.`); soundFx.playGrizzle(); }
    else if (next >= enough) { setLine(`${words} Then ${n} looks away, at nothing.`); }
    else { setLine(words); if (laugh && !small) soundFx.playGiggle(); else soundFx.playBabyCoo(); }
  };

  const pull = (f: Face, mine: string) => {
    if (face) return;
    setLine(mine);
    setFace(null);
    later(() => {
      if (tired) { went('Nothing.'); return; }
      setFace(f);
      went(small ? `A long pause. Then ${n} does it back. Did you see that?` : `${n} does it straight back, bigger.`, true);
      later(() => setFace(null), 1500);
    }, small ? 1700 : 800);
  };
  const boo = () => {
    if (!hidden) { setHidden(true); hidAt.current = performance.now(); setLine('Wait for it.'); return; }
    const waited = (performance.now() - hidAt.current) / 1000;
    setHidden(false);
    setFace(tired ? null : waited < 0.6 ? 'ooh' : 'smile');
    later(() => setFace(null), 1700);
    if (tired) went('Peekaboo.');
    else went(waited < 0.6 ? 'Too quick. They hardly knew you had gone.' : waited < 4 ? 'Peekaboo! It was you all along.' : `Peekaboo! ${n} had started to wonder.`, waited >= 0.6);
  };
  const stack = () => {
    if (falling) return;
    const next = cups + 1;
    soundFx.playClick();
    setCups(next);
    if (next < 3 || (next < 6 && Math.random() < 0.45)) { setLine(['One.', 'Two.', `Three. ${n} is leaning in.`, `Four. ${n} has gone very quiet.`, 'Five. This is a record.'][next - 1]); return; }
    later(() => {
      setFalling(true); setFace('smile');
      soundFx.playCare('put_to_sleep');
      went(`${next} cups. And down it all comes. ${n} is thrilled.`, true);
      later(() => { setFalling(false); setCups(0); setFace(null); }, 1300);
    }, 550);
  };
  const turn = () => { const next = (page + 1) % PAGES.length; soundFx.playClick(); setPage(next); if (next === 0) went(small ? `${n} is listening to your voice more than the story.` : `${n} pats the moon. Again, then.`); };

  const figure = <BabyFigure look={look} mood={mood} stage={stage} face={shown} pose={game === 'tower' ? 'sit' : 'lie'} bundled={game !== 'tower'} />;
  const go = game === 'faces' ? null : game === 'peekaboo' ? { label: hidden ? 'Peekaboo!' : 'Hide', act: boo } : game === 'tower' ? { label: 'Add a cup', act: stack } : { label: page === PAGES.length - 1 ? 'Round again' : 'Turn the page', act: turn };
  const finish = () => onDone({ game, rounds, over });

  return (
    <FullScene label={GAMES.find(g => g.id === game)!.label} onEscape={finish}>
      <div className="h-full flex flex-col">
        <div className="relative flex-1 min-h-0 overflow-hidden bg-[#c8a2c0]" aria-hidden="true" onClick={go?.act}>
          <svg className="absolute inset-0 w-full h-full" viewBox="-200 -230 400 430" preserveAspectRatio="xMidYMid meet" style={{ overflow: 'visible' }}>
            <rect x="-1500" y="-1500" width="3000" height="3000" fill="#8f82c4" /><circle r="236" cy="10" fill="#a99edb" /><circle r="190" cy="10" fill="#bdb3e6" />
            <g transform={game === 'book' ? 'translate(0 -36) scale(1.35)' : game === 'tower' ? 'translate(-62 10) scale(1.3)' : 'translate(0 66) scale(2)'}>
              <g style={{ transform: shown === 'away' ? 'rotate(-9deg)' : undefined, transition: 'transform .6s', transformOrigin: '0px 20px', ['--gaze-x' as string]: shown === 'away' ? '-6px' : '0px' }}>{figure}</g>
            </g>
            {game === 'peekaboo' && [-1, 1].map(side => (
              <g key={side} className="peek-hand" style={{ transform: hidden ? 'none' : `translate(${side * 260}px, 330px)` }}>
                <g transform={`scale(${side} 1) translate(-13 0)`}><path d="M96,150 L230,420" stroke={sleeve.base} strokeWidth="120" /><path d="M66,120 L74,40" stroke={skin.shade} strokeWidth="121" strokeLinecap="round" />{[18, 46, 75, 103].map((x, i) => <path key={x} d={`M${x + 4},40 L${x},${[-92, -116, -112, -84][i]}`} stroke={skin.shade} strokeWidth="38" strokeLinecap="round" />)}<path d="M66,120 L74,40" stroke={skin.base} strokeWidth="112" strokeLinecap="round" />{[18, 46, 75, 103].map((x, i) => <path key={x} d={`M${x + 4},40 L${x},${[-92, -116, -112, -84][i]}`} stroke={skin.base} strokeWidth="29" strokeLinecap="round" />)}<path d="M32.500,40 V-70 M60.500,40 V-84 M89,40 V-74" stroke={skin.shade} strokeWidth="2.5" strokeLinecap="round" /></g>
              </g>
            ))}
            {game === 'tower' && <g transform="translate(112 146)">{Array.from({ length: cups }, (_, i) => <g key={i} transform={`translate(0 ${-i * 34})`}><g className={falling ? 'topple' : 'cup-in'} style={{ ['--fall-x' as string]: `${(i % 2 ? 1 : -1) * (20 + i * 16)}px`, ['--fall-r' as string]: `${(i % 2 ? 1 : -1) * (60 + i * 30)}deg` }}><path d={`M${-32 + i * 2.5},-32 h${64 - i * 5} l-6,32 h${-(52 - i * 5)}Z`} fill={CUPS[i % 6]} /><path d={`M${-34 + i * 2.5},-32 h${68 - i * 5}`} stroke="#fff6e6" strokeWidth="5" strokeLinecap="round" /></g></g>)}</g>}
            {game === 'book' && <g transform="translate(0 128)"><path d="M-150,-52 h300 v124 h-300Z" fill="#d9634b" /><rect x="-142" y="-60" width="140" height="122" rx="5" fill="#fffdf6" /><rect x="2" y="-60" width="140" height="122" rx="5" fill="#fffdf6" /><rect key={page} className="story-in" x="-134" y="-52" width="124" height="106" rx="3" fill={PAGES[page].bg} /><g transform="translate(-72 0)">{PAGES[page].art(<BabyFigure look={look} mood="playful" stage={stage} bundled still />)}</g><foreignObject x="8" y="-52" width="128" height="106"><p className="h-full flex items-center justify-center text-center font-story font-bold leading-tight text-ink" style={{ fontSize: 19 }}>{PAGES[page].words}</p></foreignObject></g>}
          </svg>
        </div>
        <div className="shrink-0 w-full max-w-xl mx-auto px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <p role="status" className={`min-h-14 font-story text-xl leading-snug [overflow-wrap:anywhere] ${over ? 'text-rose-200' : ''}`}>{game === 'book' && <span className="sr-only">{PAGES[page].words} </span>}{line}</p>
          {game === 'faces' && (
            <div className="mt-2 grid grid-cols-3 gap-2.5" role="group" aria-label="Your face">
              {([['smile', 'Smile', 'You smile, slowly.'], ['tongue', 'Tongue out', 'You stick your tongue out.'], ['ooh', 'Say ooh', '"Ooooh," you say.']] as const).map(([f, label, mine]) => <button key={f} type="button" data-autofocus={f === 'smile' || undefined} onClick={() => pull(f, mine)} className="min-h-14 px-2 rounded-2xl bg-stone-800 hover:bg-stone-700 font-semibold">{label}</button>)}
            </div>
          )}
          <div className={`mt-2.5 grid gap-2.5 ${go ? 'grid-cols-[2fr_3fr]' : ''}`}>
            <button type="button" onClick={finish} className={tired || !go ? primaryButton : 'min-h-14 rounded-full bg-stone-800 hover:bg-stone-700 font-semibold'}>{tired ? 'Stop there' : 'Finish'}</button>
            {go && <button type="button" data-autofocus onClick={go.act} className={tired ? 'min-h-14 rounded-full bg-stone-800 hover:bg-stone-700 font-semibold' : primaryButton}>{go.label}</button>}
          </div>
        </div>
      </div>
    </FullScene>
  );
};
