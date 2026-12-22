/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import { after, heightAt, LIGHT_ORDER, lightAt, lightFor, readPrefs, ridge, sceneFrom, SCENES, TIMER_ORDER } from './scenes';

describe('quiet places', () => {
  it('finds a place from a link, however it was typed', () => {
    for (const s of SCENES) { expect(sceneFrom(`#${s.id}`)).toBe(s.id); expect(sceneFrom(s.id.toUpperCase())).toBe(s.id); }
    for (const odd of ['', '#', '#moon', '#join=ABCD', '#<script>']) expect(sceneFrom(odd)).toBeNull();
  });
  it('opens on the train when nothing sensible is remembered', () => {
    for (const raw of [null, '', '{', 'null', '7', '[]', '{"scene":"moon","light":4,"sound":"loud"}']) expect(readPrefs(raw)).toEqual({ scene: 'train', light: 'now', sound: true });
    expect(readPrefs('{"scene":"sea","light":"dusk","sound":false}')).toEqual({ scene: 'sea', light: 'dusk', sound: false });
  });
  it('follows the clock unless told otherwise, and keeps the fire for the dark', () => {
    expect([2, 6, 12, 19, 23].map(lightAt)).toEqual(['night', 'dawn', 'day', 'dusk', 'night']);
    const [train, fire] = ['train', 'fire'].map(id => SCENES.find(s => s.id === id)!);
    expect([lightFor(train, 'now', 12), lightFor(train, 'dusk', 12), lightFor(fire, 'day', 12)]).toEqual(['day', 'dusk', 'night']);
  });
  it('draws hills that join up with themselves', () => {
    const waves: [number, number, number][] = [[2, 34, 0.4], [5, 17, 1.9]];
    expect(heightAt(170, waves, 0)).toBeCloseTo(heightAt(170, waves, 2400), 6);
    expect(ridge(170, waves)).not.toMatch(/NaN|undefined/);
  });
  it('goes round the choices and back to the start', () => {
    for (const list of [LIGHT_ORDER, TIMER_ORDER] as const) { let x: unknown = list[0]; for (let i = 0; i < list.length; i++) x = after(list as readonly unknown[], x); expect(x).toBe(list[0]); }
  });
});
