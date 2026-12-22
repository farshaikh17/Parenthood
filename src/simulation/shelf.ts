/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { appearanceOf, HAIR_COLOURS, HAIR_STYLES, OUTFITS, SKIN_TONES } from '../scene/appearance';
import { collected, keepsakes } from '../scene/keepsakes';
import { Baby, BabyAppearance, DayLog, JournalEntry, Milestone, Parent } from '../types';
import { getDevelopmentalAgeDays } from './clock';
import { buildLetter, signature } from './letter';
import { pictureNote } from './notes';

/** A finished baby book. Small on purpose: what you'd keep, not every nappy. */
export interface ShelfPicture { id: string; title: string; words: string; day: number }
export interface ShelfBook {
  id: string; name: string; look: BabyAppearance; born: number; ageDays: number;
  totals: { feeds: number; changes: number; nights: number };
  pictures: ShelfPicture[]; letter: string[]; from: string;
}

export const SHELF_KEY = 'parenthood_shelf_v1';
export const MAX_SHELF = 24;

const rec = (x: unknown): x is Record<string, unknown> => x !== null && typeof x === 'object' && !Array.isArray(x);
const text = (x: unknown, max = 8000) => typeof x === 'string' && x.length <= max;
const count = (x: unknown) => typeof x === 'number' && Number.isFinite(x) && x >= 0;
const only = (x: Record<string, unknown>, keys: string[]) => Object.keys(x).length === keys.length && keys.every(k => Object.hasOwn(x, k));
export function isShelfBook(x: unknown): x is ShelfBook {
  return rec(x) && only(x, ['id', 'name', 'look', 'born', 'ageDays', 'totals', 'pictures', 'letter', 'from']) &&
    text(x.id, 256) && text(x.name, 200) && text(x.from, 400) && count(x.born) && (x.born as number) < 8.64e15 && count(x.ageDays) &&
    rec(x.look) && only(x.look, ['skin', 'hair', 'hairColour', 'outfit']) && Object.hasOwn(SKIN_TONES, String(x.look.skin)) && Object.hasOwn(HAIR_STYLES, String(x.look.hair)) &&
    Object.hasOwn(HAIR_COLOURS, String(x.look.hairColour)) && Object.hasOwn(OUTFITS, String(x.look.outfit)) &&
    rec(x.totals) && only(x.totals, ['feeds', 'changes', 'nights']) && Object.values(x.totals).every(count) &&
    Array.isArray(x.letter) && x.letter.length <= 40 && x.letter.every(l => text(l)) &&
    Array.isArray(x.pictures) && x.pictures.length <= 64 && x.pictures.every(p => rec(p) && only(p, ['id', 'title', 'words', 'day']) && text(p.id, 64) && text(p.title, 200) && text(p.words) && count(p.day));
}

export const totalsOf = (logs: DayLog[]) => logs.reduce((t, d) => ({ feeds: t.feeds + d.feeds, changes: t.changes + d.diaperChanges, nights: t.nights + d.nightWakings }), { feeds: 0, changes: 0, nights: 0 });

export function makeBook(baby: Baby, parents: Parent[], logs: DayLog[], milestones: Milestone[], entries: JournalEntry[]): ShelfBook {
  return {
    id: baby.id, name: baby.name.slice(0, 200), look: appearanceOf(baby), born: baby.birthTimestamp, ageDays: getDevelopmentalAgeDays(baby), totals: totalsOf(logs),
    pictures: collected(keepsakes(baby, logs, milestones)).map(k => ({ id: k.id, title: k.title, words: (pictureNote(entries, k.id) || k.caption).slice(0, 8000), day: k.day })),
    letter: buildLetter(baby, parents, logs, milestones, entries).map(l => l.slice(0, 8000)), from: signature(parents).slice(0, 400),
  };
}

export function readShelf(storage: Pick<Storage, 'getItem'>): ShelfBook[] {
  try {
    const x: unknown = JSON.parse(storage.getItem(SHELF_KEY) ?? '[]');
    return Array.isArray(x) ? x.filter(isShelfBook) : [];
  } catch { return []; }
}

/** Newest first; a book already on the shelf is replaced, not doubled. Null when they don't all fit, so none is lost quietly. */
export function withBooks(shelf: ShelfBook[], books: ShelfBook[]): ShelfBook[] | null {
  const all = [...books, ...shelf.filter(b => !books.some(n => n.id === b.id))].sort((a, b) => b.born - a.born);
  return all.length > MAX_SHELF ? null : all;
}

/** Throws if the browser refuses, so nothing is ever deleted before its book is safe. */
export function writeShelf(storage: Pick<Storage, 'setItem' | 'removeItem'>, shelf: ShelfBook[]) {
  if (shelf.length) storage.setItem(SHELF_KEY, JSON.stringify(shelf)); else storage.removeItem(SHELF_KEY);
}
