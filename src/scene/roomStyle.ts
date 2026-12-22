/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Baby, RoomStyle } from '../types';

/** Choices for the room. Daytime colours; the light of the hour is mixed in when it's drawn. */
export const WALLS: Record<RoomStyle['wall'], { label: string; base: string; mark: string }> = {
  mint: { label: 'Green with dots', base: '#a9d6d0', mark: '#b8e0da' },
  sun: { label: 'Yellow with stripes', base: '#f5d98c', mark: '#fae3a4' },
  rose: { label: 'Pink with leaves', base: '#f1bdbd', mark: '#f8d2cf' },
  sky: { label: 'Blue with stars', base: '#a5c8ec', mark: '#c4dcf5' },
};
export const RUGS: Record<RoomStyle['rug'], { label: string; base: string; edge: string }> = {
  cream: { label: 'Cream', base: '#fbf0d3', edge: '#f2d694' },
  berry: { label: 'Pink', base: '#f3a9b9', edge: '#e28398' },
  sea: { label: 'Blue', base: '#9cc6ea', edge: '#6fa3d3' },
  leaf: { label: 'Green', base: '#a9d6ad', edge: '#7cb585' },
};
export const HANGS: Record<RoomStyle['hang'], string> = { none: 'Nothing', stars: 'Moon and stars', balloon: 'A hot-air balloon', birds: 'Paper birds' };
export const PLAIN_ROOM: RoomStyle = { wall: 'mint', rug: 'cream', hang: 'none' };
export const roomOf = (baby: Pick<Baby, 'room'>): RoomStyle => baby.room ?? PLAIN_ROOM;

/** Part of the way from one colour to another. */
export function mix(from: string, to: string, t: number): string {
  const v = (h: string, i: number) => parseInt(h.slice(i, i + 2), 16);
  return '#' + [1, 3, 5].map(i => Math.round(v(from, i) + (v(to, i) - v(from, i)) * t).toString(16).padStart(2, '0')).join('');
}
const LIGHT = { day: ['#ffffff', 0], dawn: ['#f0a080', 0.4], dusk: ['#7d5a94', 0.5], night: ['#2a2560', 0.8] } as const;
export const inLight = (colour: string, light: keyof typeof LIGHT) => mix(colour, LIGHT[light][0], LIGHT[light][1]);
