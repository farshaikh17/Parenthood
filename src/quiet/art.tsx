/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { memo, useEffect, useMemo, useRef } from 'react';
import { mix } from '../scene/roomStyle';
import type { Season } from '../scene/outside';
import { Nursery } from '../scene/Nursery';
import type { BabyAppearance, DevelopmentalStage, RoomStyle } from '../types';
import { heightAt, ridge, type Light } from './scenes';

const SKY: Record<Light, [string, string, string]> = {
  dawn: ['#8ea5dd', '#f3bfae', '#ffe0b8'], day: ['#6fbdf0', '#b5e0f7', '#e9f7fc'], dusk: ['#3d3684', '#b5638f', '#ffb07c'], night: ['#0d1030', '#232559', '#44438a'],
};
const TINT: Record<Light, [string, number]> = { dawn: ['#e79a86', 0.24], day: ['#ffffff', 0], dusk: ['#5a3c7c', 0.5], night: ['#14173f', 0.74] };
/** A colour in this light, and further away the hazier. */
const paint = (light: Light) => (colour: string, far = 0) => mix(mix(colour, ...TINT[light]), SKY[light][2], far);
const roll = (n: number) => { const x = Math.sin(n * 91.7 + 13.1) * 43758.5453; return x - Math.floor(x); };
const LEAF: Record<Season, string[]> = { spring: ['#8fcf86', '#f3b3c5', '#a5d79a'], summer: ['#5fa277', '#6fb07a', '#4f936c'], autumn: ['#dc8038', '#e9a745', '#c9603a'], winter: ['#7f9a8e', '#8aa69a', '#6f8b80'] };
const FIELD: Record<Season, string[]> = { spring: ['#a6d58b', '#8cc77e', '#74b56f'], summer: ['#c9cf79', '#94c176', '#6cab6b'], autumn: ['#dcbf76', '#b9a75f', '#8f9a58'], winter: ['#e9f0f5', '#d6e2ec', '#c0d1de'] };
const wide = { viewBox: '0 0 2400 400', className: 'block h-full w-auto shrink-0', 'aria-hidden': true } as const;

const Sky: React.FC<{ light: Light; sun?: string; children?: React.ReactNode }> = ({ light, sun = '22% 72%', children }) => {
  const [x, y] = sun.split(' '), night = light === 'night';
  return (
    <div className="absolute inset-0" style={{ background: `linear-gradient(${SKY[light][0]}, ${SKY[light][1]} 55%, ${SKY[light][2]} 85%)` }}>
      {night && <svg className="absolute inset-0 w-full h-full" preserveAspectRatio="xMidYMin slice" viewBox="0 0 400 700"><g fill="#fff3c4">{Array.from({ length: 70 }, (_, i) => <circle key={i} className={i % 9 === 0 ? 'room-twinkle' : undefined} cx={roll(i) * 400} cy={roll(i + 80) ** 1.3 * 480} r={0.6 + roll(i + 160) * 1.1} />)}</g></svg>}
      <div className="absolute rounded-full" style={{ left: x, bottom: y, width: 'clamp(3rem,9vmin,5.5rem)', aspectRatio: '1', background: night ? '#fff3c4' : light === 'dusk' ? '#ffd49a' : '#fff0b8', boxShadow: `0 0 5rem 1.6rem ${night ? '#fff3c422' : '#ffe9a855'}` }} />
      {children}
    </div>
  );
};

/** One long drawing, twice, sliding past. The pieces are flat layers, so a phone hardly has to work. */
const Passing: React.FC<{ seconds: number; height?: string; bottom?: string; children: React.ReactNode }> = ({ seconds, height = '58%', bottom = '0', children }) => (
  <div className="absolute left-0 flex quiet-pass" style={{ height: `max(${height}, 17vw)`, bottom, animationDuration: `${seconds}s` }}>
    <svg {...wide}>{children}</svg><svg {...wide}>{children}</svg>
  </div>
);

const Tree: React.FC<{ x: number; y: number; s: number; leaf: string; trunk: string; bare?: boolean }> = ({ x, y, s, leaf, trunk, bare }) => (
  <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s.toFixed(2)})`}>
    <path d="M0,4 V-40 M0,-22 L-13,-40 M0,-28 L13,-46" stroke={trunk} strokeWidth="6" strokeLinecap="round" fill="none" />
    {bare ? <path d="M0,-40 V-66 M0,-48 L-12,-62 M-13,-40 L-24,-50 M13,-46 L24,-60" stroke={trunk} strokeWidth="3.4" strokeLinecap="round" fill="none" /> : <g fill={leaf}><circle cx="-15" cy="-46" r="17" /><circle cx="15" cy="-50" r="18" /><circle cx="0" cy="-66" r="20" /></g>}
  </g>
);
const Pine: React.FC<{ x: number; y: number; s: number; fill: string; snow?: string }> = ({ x, y, s, fill, snow }) => (
  <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s.toFixed(2)})`}>
    <path d="M-4,6 h8 v-20 h-8Z" fill={fill} /><path d="M0,-112 L22,-72 H12 L32,-38 H18 L40,-6 H-40 L-18,-38 H-32 L-12,-72 H-22Z" fill={fill} strokeLinejoin="round" stroke={fill} strokeWidth="4" />
    {snow && <path d="M0,-112 L22,-72 Q12,-80 6,-73 Q-2,-82 -8,-73 Q-14,-80 -22,-72Z M-12,-66 L-32,-38 Q-20,-46 -14,-38 Q-4,-48 6,-38 Q8,-54 -12,-66Z M18,-34 L40,-6 Q28,-14 20,-6 Q12,-16 4,-6 Q8,-26 18,-34Z" fill={snow} />}
  </g>
);
const House: React.FC<{ x: number; y: number; s: number; wall: string; roof: string; lit: string }> = ({ x, y, s, wall, roof, lit }) => (
  <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s})`}><rect x="-22" y="-28" width="44" height="34" fill={wall} /><path d="M-27,-27 L0,-48 L27,-27Z" fill={roof} /><rect x="-14" y="-19" width="10" height="11" fill={lit} /><rect x="5" y="-19" width="10" height="11" fill={lit} /></g>
);

type W = [number, number, number][];
const FAR: W = [[2, 34, 0.4], [5, 17, 1.9], [9, 9, 3.2]], HILL: W = [[2, 22, 2.2], [3, 14, 0.7]], MID: W = [[1, 16, 1], [3, 9, 2.5]], NEAR: W = [[2, 7, 0], [5, 4, 1]];

const TrainArt = memo<{ light: Light; season: Season }>(({ light, season }) => {
  const c = paint(light), dark = light === 'night' || light === 'dusk', lit = dark ? '#ffd98a' : c('#e8f4fa'), leaves = LEAF[season], field = FIELD[season], winter = season === 'winter';
  const trunk = c('#7d553c');
  return <>
    <Sky light={light} sun="66% 66%" />
    <Passing seconds={420}><path d={ridge(170, FAR)} fill={c('#7f9cc4', 0.45)} /><path d={ridge(196, [[3, 20, 2], [7, 10, 0.4]])} fill={c('#7aa5ae', 0.34)} /></Passing>
    <Passing seconds={170}>
      <path d={ridge(236, HILL)} fill={c(field[1], 0.24)} />
      {Array.from({ length: 34 }, (_, i) => { const x = 40 + i * 68 + roll(i) * 40; return roll(i + 40) > 0.35 && <Tree key={i} x={x} y={heightAt(236, HILL, x)} s={0.34 + roll(i + 9) * 0.2} leaf={c(leaves[i % 3], 0.2)} trunk={c('#7d553c', 0.2)} bare={winter && i % 2 > 0} />; })}
      {/* A village, and later on a smaller one that thinks it's a village */}
      {[520, 566, 604, 655, 700, 1660, 1706, 1752].map((x, i) => <House key={x} x={x} y={heightAt(236, HILL, x) + 6} s={0.72 + (i % 3) * 0.1} wall={c(['#f0e0c4', '#e7c0a0', '#dfe5ea'][i % 3], 0.1)} roof={c(['#b8604a', '#7c5a62'][i % 2], 0.1)} lit={lit} />)}
      <g transform={`translate(628 ${heightAt(236, HILL, 628) + 6})`}><rect x="-9" y="-62" width="18" height="66" fill={c('#dcd6cc', 0.1)} /><path d="M-12,-60 L0,-98 L12,-60Z" fill={c('#6d6f86', 0.1)} /><circle cy="-46" r="4.6" fill={lit} /></g>
    </Passing>
    <Passing seconds={72}>
      <path d={ridge(286, MID)} fill={c(field[0], 0.1)} />
      {Array.from({ length: 12 }, (_, i) => <path key={i} d={`M${i * 200 + 20},${(heightAt(286, MID, i * 200) + 34).toFixed(0)} q90,-14 180,0`} stroke={c(field[2], 0.1)} strokeWidth="5" fill="none" opacity=".5" />)}
      {/* A lake, once each time round */}
      <ellipse cx="1310" cy="352" rx="250" ry="24" fill={c('#7cc0e2', 0.3)} /><path d="M1180,346 h70 M1290,358 h110 M1400,345 h50" stroke={SKY[light][2]} strokeWidth="4" strokeLinecap="round" opacity=".7" />
      {[210, 262, 300, 372, 1840, 1902, 1950].map((x, i) => <g key={x} transform={`translate(${x} ${(heightAt(286, MID, x) + 26 + (i % 3) * 9).toFixed(0)})`}><path d="M-5,5 v8 M6,5 v8" stroke={c('#3d3346')} strokeWidth="3" /><ellipse rx="13" ry="9" fill={c(winter ? '#cdbda4' : '#fbf6ec')} /><circle cx={i % 2 ? -13 : 13} cy="-3" r="5.4" fill={c('#3d3346')} /></g>)}
      {[660, 730, 1010, 1600, 2100, 2190, 2290].map((x, i) => <Tree key={x} x={x} y={heightAt(286, MID, x) + 8} s={0.95 + roll(i) * 0.4} leaf={c(leaves[i % 3], 0.06)} trunk={trunk} bare={winter} />)}
      <g transform={`translate(880 ${heightAt(286, MID, 880) + 12})`}><House x={0} y={0} s={1.5} wall={c('#c9564a')} roof={c('#6d4450')} lit={lit} /></g>
      {[1500, 1545].map(x => <g key={x} transform={`translate(${x} 330)`}><circle r="15" fill={c('#e6c36c')} /><circle r="8" fill="none" stroke={c('#c79f4c')} strokeWidth="2.4" /></g>)}
    </Passing>
    <Passing seconds={24} height="50%">
      <path d={ridge(352, NEAR)} fill={c(field[2])} />
      {/* The first span belongs to a pole in the drawing before */}
      {[-400, 400, 1200, 2000].map(x => <g key={x} transform={`translate(${x} 0)`} stroke={c('#4c3a44')} fill="none"><path d="M0,380 V128 M-34,146 H34" strokeWidth="9" strokeLinecap="round" /><path d="M-30,140 Q370,236 770,140 M30,140 Q430,236 830,140" strokeWidth="2.2" opacity=".7" /></g>)}
      {Array.from({ length: 30 }, (_, i) => { const x = 40 + i * 80 + roll(i + 3) * 30, r = 17 + roll(i) * 17; return <circle key={i} cx={x} cy={372 - r * 0.4} r={r} fill={c(leaves[(i * 2) % 3])} />; })}
      <rect y="370" width="2400" height="30" fill={c(field[2])} />
    </Passing>
  </>;
});

/** A window in a wall, with whatever is outside it behind. */
const Frame: React.FC<{ wall: string; edge: string; children?: React.ReactNode; below: React.ReactNode; shelf: string; shelfEdge: string }> = ({ wall, edge, children, below, shelf, shelfEdge }) => (
  <>
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      <div className="quiet-window absolute" style={{ boxShadow: `0 0 0 .8rem ${edge}, 0 0 0 200vmax ${wall}` }} />
    </div>
    {children}
    <div className="absolute inset-x-0 bottom-0 h-[13%] pointer-events-none" style={{ background: shelf, borderTop: `.7rem solid ${shelfEdge}` }} />
    <div className="absolute inset-x-0 bottom-[13%] h-[22%] mx-auto max-w-3xl pointer-events-none" aria-hidden="true">{below}</div>
  </>
);

const Mug: React.FC<{ c: (x: string) => string; className: string }> = ({ c, className }) => (
  <svg viewBox="0 0 90 120" className={className}><path className="room-steam" d="M30,44 q-10,-14 0,-26 t0,-16 M50,44 q-10,-14 0,-26 t0,-16" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" opacity=".45" /><path d="M66,68 q22,0 18,20 q-4,16 -24,14" stroke={c('#d9634b')} strokeWidth="8" fill="none" /><path d="M10,54 H70 V104 q0,14 -14,14 H24 q-14,0 -14,-14Z" fill={c('#e8785e')} /><path d="M10,70 H70" stroke={c('#fff0dc')} strokeWidth="7" /></svg>
);
const Rabbit: React.FC<{ c: (x: string) => string; className: string }> = ({ c, className }) => (
  <svg viewBox="0 0 110 150" className={className}><g stroke={c('#a58fb4')} strokeWidth="1"><path d="M40,52 Q24,6 38,6 Q52,8 50,50Z M62,50 Q62,6 76,8 Q88,14 72,54Z" fill={c('#e9dcf0')} /><ellipse cx="55" cy="112" rx="34" ry="38" fill={c('#e9dcf0')} /><circle cx="56" cy="66" r="28" fill={c('#f3e9f7')} /></g><path d="M42,64 q5,5 10,0 M62,64 q5,5 10,0" stroke={c('#4c3a58')} strokeWidth="3.4" strokeLinecap="round" fill="none" /><path d="M53,74 h8 l-4,5Z" fill={c('#e88f9d')} /><path d="M30,88 Q56,104 82,88 L78,102 Q56,114 32,102Z" fill={c('#ffc861')} /><ellipse cx="38" cy="144" rx="16" ry="8" fill={c('#f3e9f7')} /><ellipse cx="74" cy="144" rx="16" ry="8" fill={c('#f3e9f7')} /></svg>
);

const TrainScene: React.FC<{ light: Light; season: Season; whistle: number }> = ({ light, season, whistle }) => {
  const inside = (x: string) => mix(x, light === 'day' || light === 'dawn' ? '#ffffff' : '#2a1f4a', light === 'night' ? 0.38 : light === 'dusk' ? 0.2 : 0);
  return <>
    <div className="quiet-window absolute overflow-hidden"><TrainArt light={light} season={season} />
      <div className="absolute inset-0" style={{ background: 'linear-gradient(115deg, #ffffff1f 0 12%, transparent 12% 19%, #ffffff14 19% 24%, transparent 24%)' }} /></div>
    <Frame wall={inside('#4f7f7a')} edge={inside('#f1dfb8')} shelf={inside('#a97247')} shelfEdge={inside('#c08a5b')} below={
      <div className="quiet-jolt h-full"><Rabbit key={whistle} c={inside} className={`absolute bottom-0 left-[9%] h-[94%] ${whistle ? 'quiet-nod' : ''}`} /><Mug c={inside} className="absolute bottom-0 right-[12%] h-[70%]" /></div>
    } />
  </>;
};

/** Rain and snow are one small tile, sliding. */
const tile = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
/** Scattered, but never two on top of each other. */
const flakes = (seed: number, across: number, big: number) => tile(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300">${Array.from({ length: across * across }, (_, i) => { const cell = 300 / across, n = i + seed; return `<circle cx="${((i % across + 0.15 + roll(n) * 0.7) * cell).toFixed(0)}" cy="${((Math.floor(i / across) + 0.15 + roll(n + 50) * 0.7) * cell).toFixed(0)}" r="${(big * (0.55 + roll(n + 100) * 0.45)).toFixed(1)}" fill="#fff"/>`; }).join('')}</svg>`);
const [FAR_SNOW, MID_SNOW, NEAR_SNOW] = [flakes(1, 5, 2.6), flakes(200, 4, 3), flakes(500, 3, 3.2)];
const DROPS = tile(`<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240">${Array.from({ length: 13 }, (_, i) => { const x = roll(i + 5) * 230, y = roll(i + 35) * 200; return `<path d="M${x.toFixed(0)},${y.toFixed(0)} l-3,26" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity="${(0.25 + roll(i) * 0.4).toFixed(2)}"/>`; }).join('')}</svg>`);
const BEADS = tile(`<svg xmlns="http://www.w3.org/2000/svg" width="260" height="300">${Array.from({ length: 34 }, (_, i) => { const x = roll(i + 7) * 250 + 5, y = roll(i + 47) * 290 + 5, r = 1.2 + roll(i + 90) ** 3 * 4.6; return `<ellipse cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="${r.toFixed(1)}" ry="${(r * 1.2).toFixed(1)}" fill="#fff" opacity=".3"/><circle cx="${(x - r * 0.3).toFixed(1)}" cy="${(y - r * 0.4).toFixed(1)}" r="${(r * 0.32).toFixed(1)}" fill="#fff" opacity=".7"/>`; }).join('')}</svg>`);
const Falling: React.FC<{ what: string; size: number; seconds: number; opacity?: number }> = ({ what, size, seconds, opacity = 1 }) => (
  <div className="quiet-fall absolute inset-x-0 pointer-events-none" style={{ top: -size, bottom: 0, backgroundImage: what, backgroundSize: `${size}px ${size}px`, opacity, animationDuration: `${seconds}s`, ['--fall' as string]: `${size}px` }} />
);

/** Breath on the glass. A finger clears it, and slowly it comes back. */
const Mist: React.FC = () => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current, g = canvas?.getContext('2d');
    if (!canvas || !g) return;
    const LASTS = 26_000;
    let marks: { x: number; y: number; px: number; py: number; at: number }[] = [], frame = 0, last = 0, from: { x: number; y: number } | null = null;
    const draw = () => {
      const now = performance.now(), { width: w, height: h } = canvas;
      g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h);
      const mist = g.createLinearGradient(0, 0, 0, h); mist.addColorStop(0, 'rgba(214,224,240,.16)'); mist.addColorStop(1, 'rgba(214,224,240,.5)');
      g.fillStyle = mist; g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'destination-out'; g.lineCap = 'round';
      marks = marks.filter(m => now - m.at < LASTS);
      for (const m of marks) { g.strokeStyle = `rgba(0,0,0,${Math.min(1, 1.5 * (1 - (now - m.at) / LASTS))})`; g.lineWidth = 24; g.beginPath(); g.moveTo(m.px, m.py); g.lineTo(m.x + 0.01, m.y); g.stroke(); }
    };
    // Only runs while there is something on the glass
    const loop = (t: number) => { if (t - last > 50) { last = t; draw(); } frame = marks.length ? requestAnimationFrame(loop) : 0; };
    const size = () => { canvas.width = Math.max(1, canvas.clientWidth); canvas.height = Math.max(1, canvas.clientHeight); draw(); };
    const at = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const mark = (p: { x: number; y: number }) => { const f = from ?? p; if (marks.length > 1500) marks.shift(); marks.push({ ...p, px: f.x, py: f.y, at: performance.now() }); from = p; if (!frame) frame = requestAnimationFrame(loop); };
    const down = (e: PointerEvent) => { from = null; canvas.setPointerCapture?.(e.pointerId); mark(at(e)); };
    const move = (e: PointerEvent) => { if (from) mark(at(e)); };
    const up = () => { from = null; };
    const watch = new ResizeObserver(size); watch.observe(canvas);
    canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    return () => { watch.disconnect(); cancelAnimationFrame(frame); canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up); };
  }, []);
  return <canvas ref={ref} data-mist className="absolute inset-0 w-full h-full touch-none cursor-pointer" aria-hidden="true" />;
};

const RainScene: React.FC<{ light: Light }> = ({ light }) => {
  const wet = (x: string) => mix(paint(light)(x), light === 'night' ? '#1b1f48' : '#8393ab', 0.3), dark = light !== 'day', lamp = light !== 'day' && light !== 'dawn';
  const inside = (x: string) => mix(x, '#2a1f4a', light === 'night' ? 0.4 : light === 'dusk' ? 0.22 : 0);
  const sky = SKY[light].map(s => mix(s, light === 'night' ? '#20244f' : '#8f9db3', 0.55));
  const roofs = useMemo(() => Array.from({ length: 22 }, (_, i) => ({ x: i * 110 - 20, h: 90 + roll(i) * 150, w: 118, c: ['#8a6a78', '#7a7c98', '#a3806f', '#6f7f8f'][i % 4] })), []);
  return <>
    <div className="quiet-window absolute overflow-hidden">
      <div className="absolute inset-0" style={{ background: `linear-gradient(${sky[0]}, ${sky[2]})` }} />
      <svg viewBox="0 0 2400 400" preserveAspectRatio="xMidYMax slice" className="absolute inset-x-0 bottom-0 w-full h-[62%]" aria-hidden="true">
        {roofs.map((r, i) => <g key={i} transform={`translate(${r.x} ${400 - r.h})`}><rect width={r.w} height={r.h} fill={wet(r.c)} />{i % 3 ? <path d={`M-6,2 L${r.w / 2},-44 L${r.w + 6},2Z`} fill={wet('#5d4756')} /> : <path d={`M-4,-9 h${r.w + 8} v14 h-${r.w + 8}Z M20,-9 v-24 h16 v24Z`} fill={wet('#5d4756')} />}
          {[22, 64, 106].flatMap((y, row) => [18, 52, 84].map((x, col) => y < r.h - 16 && <rect key={`${x}${y}`} x={x} y={y} width="17" height="22" rx="1.5" fill={roll(i * 9 + row * 3 + col) > (dark ? 0.52 : 0.85) ? '#ffd98a' : wet('#4d5674')} />))}</g>)}
      </svg>
      <Falling what={DROPS} size={300} seconds={0.85} /><Falling what={DROPS} size={190} seconds={0.8} opacity={0.5} />
      <Mist />
      <div className="absolute inset-0 pointer-events-none" style={{ backgroundImage: BEADS }} />
      {Array.from({ length: 9 }, (_, i) => <i key={i} className="quiet-run absolute top-0 h-full pointer-events-none" style={{ left: `${4 + i * 11 + roll(i) * 6}%`, animationDuration: `${9 + roll(i + 4) * 12}s`, animationDelay: `${-roll(i + 20) * 20}s` }}><b className="absolute bottom-0 -left-[3px] w-[7px] h-[9px] rounded-full bg-white/60" /><b className="absolute bottom-[9px] left-0 w-px h-16 bg-gradient-to-t from-white/50 to-transparent" /></i>)}
    </div>
    <Frame wall={inside('#7a5f86')} edge={inside('#f0e2cf')} shelf={inside('#8a5b46')} shelfEdge={inside('#a97259')} below={<>
      <svg viewBox="0 0 220 120" className="absolute bottom-0 left-[6%] h-[82%]"><g className="room-tail" style={{ transformOrigin: '176px 108px' }}><path d="M170,108 q44,6 38,-26" stroke={inside('#4a4258')} strokeWidth="15" strokeLinecap="round" fill="none" /></g><path className="baby-breathe-slow" style={{ transformOrigin: '110px 118px' }} d="M36,118 Q30,56 92,52 Q176,44 186,118Z" fill={inside('#5a5069')} /><path d="M24,112 Q14,76 26,58 L36,68 H58 L68,56 Q82,78 74,104 Q48,124 24,112Z" fill={inside('#655a76')} /><path d="M32,88 q6,5 11,0 M54,88 q6,5 11,0" stroke={inside('#241d30')} strokeWidth="3" strokeLinecap="round" fill="none" /><path d="M46,96 h7 l-3.5,4Z" fill={inside('#e59aa5')} /></svg>
      <Mug c={inside} className="absolute bottom-0 right-[8%] h-[62%]" />
    </>}>{lamp && <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(circle at 88% 84%, #ffc86138, transparent 46%)' }} />}</Frame>
  </>;
};

const Swell: React.FC<{ base: number; fill: string; foam?: string; seconds: number; waves: W; height: string }> = ({ base, fill, foam, seconds, waves, height }) => (
  <div className="absolute left-0 bottom-0 flex quiet-swell" style={{ height, animationDuration: `${seconds}s` }}>
    {[0, 1].map(k => <svg key={k} {...wide}><path d={ridge(base, waves)} fill={fill} />{foam && <path d={ridge(base, waves).replace(/^M0,400 L/, 'M').replace(/ L2400,400Z$/, '')} stroke={foam} strokeWidth="5" fill="none" strokeLinecap="round" />}</svg>)}
  </div>
);
const SeaScene: React.FC<{ light: Light; rings: Mark[] }> = ({ light, rings }) => {
  const c = paint(light), dark = light === 'night' || light === 'dusk';
  return <>
    <Sky light={light} sun="58% 60%" />
    <div className="absolute inset-x-0 bottom-0 h-[52%]" style={{ background: `linear-gradient(${c('#8fcbe6', 0.35)}, ${c('#3f8fc0')})` }}>
      <div className="absolute top-0 h-[46%] w-[clamp(5rem,16vmin,9rem)] left-[calc(58%-1.4rem)] room-twinkle" style={{ background: `repeating-linear-gradient(transparent 0 9px, ${dark ? '#ffe3a366' : '#ffffff88'} 9px 12px)`, clipPath: 'polygon(35% 0, 65% 0, 100% 100%, 0 100%)' }} />
    </div>
    <svg viewBox="0 0 300 300" preserveAspectRatio="xMinYMax meet" className="absolute left-0 bottom-[45%] h-[30%] pointer-events-none overflow-visible" aria-hidden="true">
      {dark && <path className="quiet-beam" d="M92,64 L900,-60 L900,150Z" fill="#ffe9a8" opacity=".22" />}
      <path d="M0,300 V232 Q60,196 128,226 Q170,246 190,300Z" fill={c('#6d6f86', 0.12)} /><path d="M72,224 L80,84 H104 L112,224Z" fill={c('#fbf3e6')} /><path d="M77,176 H109 L107,140 H79Z M80,104 H104 L103,84 H81Z" fill={c('#d9634b')} /><rect x="78" y="52" width="28" height="26" fill={dark ? '#ffe9a8' : c('#dff0f6')} /><path d="M72,84 h40 v-7 h-40Z M74,53 L92,34 L110,53Z" fill={c('#5a3a46')} />
    </svg>
    <Swell height="56%" base={120} waves={[[8, 5, 0], [13, 3, 1]]} seconds={34} fill={c('#66b3da', 0.12)} />
    <svg viewBox="0 0 160 170" className="quiet-bob absolute h-[17%] left-[62%] bottom-[31%]" aria-hidden="true"><path d="M78,132 V14" stroke={c('#7d553c')} strokeWidth="5" /><path d="M84,18 Q142,64 134,120 H84Z" fill={c('#fff6e6')} /><path d="M72,34 Q36,78 30,120 H72Z" fill={c('#e8785e')} /><path d="M14,130 H146 Q134,164 108,164 H48 Q24,164 14,130Z" fill={c('#4a7fbd')} />{dark && <circle cx="78" cy="14" r="6" fill="#ffd98a" />}</svg>
    <Swell height="50%" base={170} waves={[[6, 9, 2], [11, 4, 0]]} seconds={25} fill={c('#4f9fcd', 0.05)} foam={c('#a9dcf2', 0.2)} />
    <Swell height="46%" base={232} waves={[[5, 12, 1], [9, 5, 3]]} seconds={19} fill={c('#3b87b8')} foam={c('#bfe6f5', 0.1)} />
    <Swell height="42%" base={300} waves={[[4, 14, 0], [7, 6, 2]]} seconds={14} fill={c('#2f719f')} foam={c('#e4f6fc')} />
    {rings.map(r => <span key={r.key} className="quiet-ring absolute pointer-events-none" style={{ left: r.x, top: r.y }} />)}
  </>;
};

const SnowScene: React.FC<{ light: Light; hoot: number }> = ({ light, hoot }) => {
  const c = paint(light), dark = light !== 'day', pale = c('#eef4f9'), G1: W = [[1, 12, 0.6], [2, 8, 2]];
  return <>
    <Sky light={light} sun="24% 74%" />
    <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 w-full h-full" aria-hidden="true">
      <path d={ridge(400, [[2, 50, 1], [3, 26, 0]], 1200, 700)} fill={c('#9fb4d2', 0.35)} />
      {Array.from({ length: 30 }, (_, i) => <Pine key={i} x={i * 42 + roll(i) * 20 - 10} y={476 + roll(i + 7) * 18} s={0.62 + roll(i + 3) * 0.34} fill={c('#5f8a86', 0.24)} />)}
      <path d={ridge(480, G1, 1200, 700)} fill={mix(pale, SKY[light][1], 0.16)} />
      <g transform="translate(604 540)">
        {[0, 1, 2].map(i => <circle key={i} className="quiet-smoke" style={{ animationDelay: `${-i * 2.6}s` }} cx="46" cy="-126" r="11" fill={c('#f3effa')} />)}
        <rect x="34" y="-122" width="22" height="44" fill={c('#8a6a62')} /><rect x="-74" y="-62" width="148" height="70" fill={c('#9c6248')} /><path d="M-74,-44 h148 M-74,-26 h148 M-74,-8 h148" stroke={c('#7d4c38')} strokeWidth="3" /><path d="M-92,-56 L0,-122 L92,-56 Q84,-46 70,-53 L0,-100 L-70,-53 Q-84,-46 -92,-56Z" fill={pale} /><path d="M-70,-54 L0,-102 L70,-54Z" fill={c('#7d4c38')} />
        <rect x="-54" y="-44" width="34" height="30" fill={dark ? '#ffd98a' : '#ffe9b8'} /><path d="M-37,-44 v30 M-54,-29 h34" stroke={c('#7d4c38')} strokeWidth="3" /><rect x="12" y="-46" width="30" height="54" rx="3" fill={c('#d9634b')} />{dark && <ellipse cx="-37" cy="24" rx="62" ry="13" fill="#ffd98a" opacity=".3" />}
      </g>
      {[[330, 560, 1.7], [410, 590, 1.25], [800, 566, 1.6], [900, 600, 2.1], [240, 610, 2.2]].map(([x, y, s], i) => <Pine key={x} x={x} y={y} s={s} fill={c(i % 2 ? '#3d6f68' : '#4a7d72', 0.04)} snow={pale} />)}
      <path d={ridge(604, [[1, 14, 3], [3, 5, 0]], 1200, 700)} fill={pale} />
      {hoot > 0 && <g key={hoot} className="quiet-owl" transform="translate(800 440)"><circle cx="-7" r="6" fill="#ffc861" /><circle cx="7" r="6" fill="#ffc861" /><circle cx="-7" r="2.6" fill="#241d30" /><circle cx="7" r="2.6" fill="#241d30" /></g>}
    </svg>
    <Falling what={FAR_SNOW} size={210} seconds={16} opacity={0.55} /><Falling what={MID_SNOW} size={370} seconds={17} opacity={0.8} /><Falling what={NEAR_SNOW} size={590} seconds={18} opacity={0.9} />
  </>;
};

const FireScene: React.FC<{ stars: Mark[] }> = ({ stars }) => (
  <>
    <div className="absolute inset-0" style={{ background: 'linear-gradient(#080a22, #1a1c4d 45%, #3a3579 70%, #5a4a8a)' }} />
    <svg viewBox="-700 -700 1400 1400" preserveAspectRatio="xMidYMid slice" className="quiet-turn absolute left-1/2 top-[34%] w-[200vmax] -ml-[100vmax] -mt-[100vmax] aspect-square pointer-events-none" aria-hidden="true">
      <g fill="#fff3c4">{Array.from({ length: 760 }, (_, i) => { const a = roll(i) * Math.PI * 2, r = Math.sqrt(roll(i + 1400)) * 690; return <circle key={i} cx={(Math.cos(a) * r).toFixed(1)} cy={(Math.sin(a) * r).toFixed(1)} r={(0.5 + roll(i + 2800) ** 4 * 2).toFixed(2)} opacity={(0.45 + roll(i + 99) * 0.55).toFixed(2)} />; })}</g>
    </svg>
    {stars.map(s => <span key={s.key} className="quiet-shoot absolute pointer-events-none" style={{ left: s.x, top: s.y }} />)}
    <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
      <path d={ridge(442, [[2, 30, 2], [5, 12, 0]], 1200, 510)} fill="#24235a" />
      {Array.from({ length: 34 }, (_, i) => <Pine key={i} x={i * 37 + roll(i) * 18 - 14} y={506} s={0.4 + roll(i + 2) * 0.35} fill="#17183f" />)}
      <rect y="504" width="1200" height="200" fill="#2b2b66" />
      {Array.from({ length: 16 }, (_, i) => <path key={i} className={i % 3 ? undefined : 'room-twinkle'} d={`M${(roll(i) * 1150).toFixed(0)},${516 + (i % 6) * 9} h${(30 + roll(i + 5) * 90).toFixed(0)}`} stroke={i % 4 ? '#4b4b94' : '#e0a267'} strokeWidth="2.6" strokeLinecap="round" opacity=".7" />)}
      <path d="M0,590 Q300,556 600,578 T1200,570 V700 H0Z" fill="#141432" /><path d="M0,590 Q300,556 600,578 T1200,570" stroke="#2c2b5c" strokeWidth="4" fill="none" />
      <ellipse cx="600" cy="626" rx="210" ry="38" fill="#ff9d4a" opacity=".2" className="room-twinkle" />
      <g transform="translate(752 620)"><path d="M-74,10 L0,-96 L88,10Z" fill="#b8604a" /><path d="M0,-96 L88,10 H26Z" fill="#8a4440" /><path d="M-12,10 L0,-60 L16,10Z" fill="#ffd98a" opacity=".85" /></g>
      <g transform="translate(590 628)">
        <g style={{ transformOrigin: '0 0' }} className="flame"><path d="M0,-86 Q34,-44 26,-16 Q20,6 0,6 Q-22,6 -27,-16 Q-32,-38 -10,-52 Q-10,-70 0,-86Z" fill="#ff8a3c" /></g><g style={{ transformOrigin: '0 0', animationDelay: '-.35s' }} className="flame"><path d="M1,-56 Q20,-30 15,-10 Q11,4 0,4 Q-13,4 -16,-10 Q-18,-26 1,-56Z" fill="#ffd45c" /></g>
        <path d="M-40,10 L36,-6 M40,10 L-36,-6" stroke="#5a3a34" strokeWidth="13" strokeLinecap="round" />
        {[0, 1, 2, 3, 4].map(i => <circle key={i} className="quiet-ember" style={{ animationDelay: `${-i * 1.1}s`, ['--drift' as string]: `${(i - 2) * 14}px` }} r="2.6" cy="-50" fill="#ffc861" />)}
      </g>
      <path d="M430,650 h84" stroke="#4a3030" strokeWidth="20" strokeLinecap="round" />
    </svg>
    {Array.from({ length: 8 }, (_, i) => <i key={i} className="quiet-firefly absolute w-1.5 h-1.5 rounded-full bg-[#e8ff9a] pointer-events-none" style={{ left: `${8 + i * 11.5}%`, bottom: `${9 + roll(i) * 17}%`, boxShadow: '0 0 10px 3px #e8ff9a66', animationDelay: `${-roll(i + 3) * 9}s`, animationDuration: `${7 + roll(i + 8) * 5}s` }} />)}
  </>
);

export interface Mark { key: number; x: number; y: number }
export interface OwnBaby { name: string; look: BabyAppearance; stage: DevelopmentalStage; room?: RoomStyle }
const CALM = { rooting: false, lipSmacking: false, kneesUp: false, heavyNappy: false, rubbingEyes: false, snuffly: false };
const HOURS: Record<Light, number> = { dawn: 6.5, day: 13, dusk: 19.5, night: 1 };

export const SceneArt: React.FC<{ id: string; light: Light; season: Season; marks: Mark[]; baby: OwnBaby }> = ({ id, light, season, marks, baby }) => {
  const touched = marks.at(-1)?.key ?? 0;
  switch (id) {
    case 'rain': return <RainScene light={light} />;
    case 'sea': return <SeaScene light={light} rings={marks} />;
    case 'snow': return <SnowScene light={light} hoot={touched} />;
    case 'fire': return <FireScene stars={marks} />;
    case 'nursery': return <Nursery centred className="absolute inset-0 w-full h-full" look={baby.look} mood="sleeping_deep" stage={baby.stage} cues={CALM} hour={HOURS[light]} season={season} room={baby.room} />;
    default: return <TrainScene light={light} season={season} whistle={touched} />;
  }
};
