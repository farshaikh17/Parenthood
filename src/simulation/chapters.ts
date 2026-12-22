/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** The six months, told in seven parts. Boundaries are developmental days; nothing is stored. */
export interface Chapter { title: string; from: number; until: number; age: string; text: string }

export const CHAPTERS: Chapter[] = [
  { title: 'The first days', from: 0, until: 7, age: 'Birth to one week', text: 'Everything is new, to all of you. Day and night mean nothing yet.' },
  { title: 'The blur', from: 7, until: 28, age: 'One to four weeks', text: "Feed, change, sleep, again. Somewhere in here you stop counting and start recognising the cry." },
  { title: 'The loud weeks', from: 28, until: 56, age: 'Four to eight weeks', text: "Many babies cry most around now, often in the evenings. It isn't something you did, and it eases." },
  { title: 'Somebody in there', from: 56, until: 91, age: 'Two to three months', text: 'The looking around turns into looking at you. Small sounds that seem to want an answer.' },
  { title: 'Hands', from: 91, until: 119, age: 'Three to four months', text: 'They have found their own hands, and both of them are going in the mouth.' },
  { title: 'Nights, again', from: 119, until: 150, age: 'Four to five months', text: 'Sleep often changes around four months, just when you thought you had it worked out.' },
  { title: 'Rolling along', from: 150, until: 182, age: 'Five to six months', text: 'Reaching, rolling, and watching every mouthful you eat.' },
];

export const chapterIndex = (ageDays: number) => {
  const i = CHAPTERS.findIndex(c => ageDays < c.until);
  return i === -1 ? CHAPTERS.length - 1 : i;
};

const NUMBERS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven'];
export const chapterNumber = (i: number) => `Chapter ${NUMBERS[i]}`;
