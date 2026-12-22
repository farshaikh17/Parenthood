/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import { answerTouch, TouchZone } from './touch';
import { stillness, sway, SWAYS_TO_SETTLE } from './rocking';
import { catAt, weatherAt } from './outside';
import { collected, keepsakes } from './keepsakes';
import { CHAPTERS, chapterIndex } from '../simulation/chapters';
import { JOURNEY_END_AGE_DAYS } from '../simulation/clock';
import { isPictureNote, pictureNote, withPictureNote } from '../simulation/notes';
import { emptyDayLog } from '../simulation/dayLog';
import { INITIAL_MILESTONES } from '../simulation/initialData';
import { createMockBaby, createMockState } from '../simulation/testUtils';
import { SONGS, songBeats } from '../utils/songs';

describe('touching the baby', () => {
  const calm = { hunger: 10, gasDiscomfort: 5, diaperSoiled: 0, sleepiness: 20, isSleeping: false };
  const zones: TouchZone[] = ['cheek', 'tummy', 'nappy', 'hand', 'foot'];
  it('each part answers for its own need', () => {
    expect(answerTouch('cheek', 'Mia', createMockState({ ...calm, hunger: 80, mood: 'fussy' }), 'newborn').reaction).toBe('turn');
    expect(answerTouch('cheek', 'Mia', createMockState({ ...calm, gasDiscomfort: 80, mood: 'fussy' }), 'newborn').text).toMatch(/something else/);
    expect(answerTouch('tummy', 'Mia', createMockState({ ...calm, gasDiscomfort: 80, mood: 'fussy' }), 'newborn').reaction).toBe('tense');
    expect(answerTouch('tummy', 'Mia', createMockState({ ...calm, hunger: 80, mood: 'fussy' }), 'newborn').text).toMatch(/somewhere else/);
    expect(answerTouch('nappy', 'Mia', createMockState({ ...calm, diaperSoiled: 85 }), 'newborn').text).toMatch(/Heavy/);
  });
  it('a newborn never laughs, and a sleeping baby is never tickled awake', () => {
    expect(answerTouch('foot', 'Mia', createMockState({ ...calm, mood: 'playful' }), 'newborn').sound).not.toBe('giggle');
    expect(answerTouch('foot', 'Mia', createMockState({ ...calm, mood: 'playful' }), 'infant_4_6mo').sound).toBe('giggle');
    for (const z of zones) expect(['none', 'sigh']).toContain(answerTouch(z, 'Mia', createMockState({ ...calm, isSleeping: true, mood: 'sleeping_deep' }), 'infant_4_6mo').sound);
  });
});

describe('rocking', () => {
  const rock = (halfMs: number, count: number, width = 0.8) => {
    let r = stillness();
    for (let i = 0; i <= count; i++) for (let k = 1; k <= 10; k++) r = sway(r, (i % 2 ? -1 : 1) * width * (k / 5 - 1), i * halfMs + (k * halfMs) / 10);
    return r;
  };
  it('slow, even sways settle the baby', () => expect(rock(1200, SWAYS_TO_SETTLE + 1).calm).toBeCloseTo(1));
  it('quick movement never does', () => { const r = rock(200, 60); expect(r.calm).toBe(0); expect(r.tooFast).toBe(true); });
  it('tiny jitters count for nothing', () => expect(rock(1200, 20, 0.1).calm).toBe(0));
});

describe('outside the window', () => {
  it('is the same whenever you look at the same time, and cats avoid rain', () => {
    const hours = Array.from({ length: 2000 }, (_, i) => 1_700_000_000_000 + i * 3_600_000);
    for (const h of hours) { expect(weatherAt(h)).toBe(weatherAt(h)); if (weatherAt(h) === 'rain') expect(catAt(h)).toBe(false); }
    expect(new Set(hours.map(h => weatherAt(h, 'summer'))).size).toBe(3);
    const cats = hours.filter(catAt).length / hours.length;
    expect(cats).toBeGreaterThan(0.1); expect(cats).toBeLessThan(0.4);
  });
});

describe('chapters', () => {
  it('cover the whole journey with no gaps', () => {
    expect(CHAPTERS[0].from).toBe(0);
    CHAPTERS.slice(1).forEach((c, i) => expect(c.from).toBe(CHAPTERS[i].until));
    expect(CHAPTERS[CHAPTERS.length - 1].until).toBe(JOURNEY_END_AGE_DAYS);
    expect([0, 6.9, 7, 118, 181, 182, 400].map(chapterIndex)).toEqual([0, 0, 1, 4, 6, 7, 11]);
  });
});

describe('writing on the back of a picture', () => {
  const baby = createMockBaby();
  const logs = [{ ...emptyDayLog(0), feeds: 2 }];
  const k = collected(keepsakes(baby, logs, INITIAL_MILESTONES))[0];
  it('keeps one note for each picture, and an empty note removes it', () => {
    let e = withPictureNote([], k, '  We cried too.  ', logs, 'today');
    e = withPictureNote(e, k, 'We all cried.', logs, 'today');
    expect(e).toHaveLength(1);
    expect(isPictureNote(e[0])).toBe(true);
    expect(pictureNote(e, k.id)).toBe('We all cried.');
    expect(withPictureNote(e, k, ' ', logs, 'today')).toHaveLength(0);
  });
});

describe('lullabies', () => {
  it('fill whole bars, with a low note for each', () => {
    for (const s of SONGS) {
      const beats = songBeats(s) - s.pickup;
      expect(s.bass.length, s.title).toBe(Math.ceil(beats / s.bar));
      expect(beats % s.bar === 0 || s.pickup > 0, s.title).toBe(true);
    }
  });
});
