/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Ambience } from '../utils/audio';

export type SceneId = 'train' | 'rain' | 'sea' | 'snow' | 'fire' | 'nursery';
export type Light = 'dawn' | 'day' | 'dusk' | 'night';
export type LightChoice = 'now' | Light;

export interface QuietScene { id: SceneId; title: string; short: string; line: string; sound: Ambience; /** Only ever looks right in one light. */ always?: Light }

export const SCENES: QuietScene[] = [
  { id: 'train', title: 'The slow train', short: 'Train', line: "It gets there when it gets there. You're not driving.", sound: 'train' },
  { id: 'rain', title: 'Rain on the window', short: 'Rain', line: 'You are inside. You can draw on the glass.', sound: 'downpour' },
  { id: 'sea', title: 'The sea', short: 'Sea', line: 'It does this all day. Touch the water if you like.', sound: 'sea' },
  { id: 'snow', title: 'Snowed in', short: 'Snow', line: 'Nobody is expecting you anywhere.', sound: 'wind' },
  { id: 'fire', title: 'A fire by the lake', short: 'Fire', line: 'Touch the sky for a shooting star.', sound: 'fire', always: 'night' },
  { id: 'nursery', title: 'Asleep at last', short: 'Nursery', line: 'Nobody move.', sound: 'hush' },
];

export const sceneFrom = (text: string): SceneId | null => SCENES.find(s => s.id === text.replace(/^#/, '').toLowerCase())?.id ?? null;
export const lightAt = (hour: number): Light => (hour < 5 || hour >= 21 ? 'night' : hour < 8 ? 'dawn' : hour < 18 ? 'day' : 'dusk');
export const lightFor = (scene: QuietScene, choice: LightChoice, hour: number): Light => scene.always ?? (choice === 'now' ? lightAt(hour) : choice);

export const LIGHT_NAMES: Record<LightChoice, string> = { now: 'Now', dawn: 'Morning', day: 'Day', dusk: 'Dusk', night: 'Night' };
export const LIGHT_ORDER: LightChoice[] = ['now', 'dawn', 'day', 'dusk', 'night'];
export const TIMER_ORDER = [0, 15, 30, 60] as const;
export const after = <T,>(list: readonly T[], x: T): T => list[(list.indexOf(x) + 1) % list.length];

export interface QuietPrefs { scene: SceneId; light: LightChoice; sound: boolean }
export const QUIET_KEY = 'parenthood_quiet_v1';
export function readPrefs(raw: string | null): QuietPrefs {
  let p: Partial<Record<keyof QuietPrefs, unknown>> = {};
  try { const x = JSON.parse(raw ?? '{}'); if (x && typeof x === 'object') p = x; } catch { /* start fresh */ }
  return {
    scene: (typeof p.scene === 'string' && sceneFrom(p.scene)) || 'train',
    light: LIGHT_ORDER.find(l => l === p.light) ?? 'now',
    sound: p.sound !== false,
  };
}

/** In for four, out for six. A longer breath out than in is the whole trick. */
export const BREATH = { in: 4000, out: 6000 };

/** A line of hills that meets itself at both ends, so it can go past for ever. */
export function ridge(base: number, waves: [times: number, height: number, shift: number][], width = 2400, bottom = 400): string {
  let d = `M0,${bottom}`;
  for (let x = 0; x <= width; x += 20) d += ` L${x},${heightAt(base, waves, x, width).toFixed(1)}`;
  return `${d} L${width},${bottom}Z`;
}
export const heightAt = (base: number, waves: [number, number, number][], x: number, width = 2400) =>
  waves.reduce((y, [n, h, s]) => y - Math.sin((x / width) * Math.PI * 2 * n + s) * h, base);
