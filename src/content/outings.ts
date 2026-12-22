/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** Places to go. Each has five things to notice; the baby notices whatever you do. */
export interface Sight { id: string; label: string; line: string }
export interface Place { id: 'block' | 'park' | 'town' | 'sea'; label: string; note: string; from: number; /** Hours it makes sense to go. Always, if left out. */ open?: [number, number]; sights: Sight[] }

export const PLACES: Place[] = [
  { id: 'block', label: 'Round the block', note: 'Ten minutes. Shoes optional.', from: 0, sights: [
    { id: 'cat', label: 'The cat from next door', line: "The cat from next door, on business of its own. You all pretend you haven't met." },
    { id: 'window', label: 'A lit window', line: 'Somebody else is up with a light on. You wonder if they have one too.' },
    { id: 'postbox', label: 'A postbox', line: 'Very red. The best thing in the street, clearly.' },
    { id: 'fox', label: 'A fox', line: 'A fox, quite still, looking at you both. Then not there.' },
    { id: 'moon', label: 'The moon', line: 'The moon, following you home. You point. They look at your finger.' },
  ] },
  { id: 'park', label: 'The park', note: 'Trees, ducks, other people with prams.', from: 7, open: [7, 21], sights: [
    { id: 'duck', label: 'A duck', line: 'A duck. It says the thing. Total silence from the pram.' },
    { id: 'dog', label: 'A friendly dog', line: 'A dog, being held back by someone saying it only wants to say hello.' },
    { id: 'tree', label: 'Leaves moving', line: "Light through leaves. You'd forgotten you could just look at that." },
    { id: 'kite', label: 'A kite', line: 'Somebody has got a kite up. Both of you watch until your necks hurt.' },
    { id: 'squirrel', label: 'A squirrel', line: 'A squirrel with a whole crisp packet. A role model.' },
  ] },
  { id: 'town', label: 'Into town', note: 'For one thing. You will come back without it.', from: 28, open: [8, 20], sights: [
    { id: 'bus', label: 'A bus', line: 'A bus. Enormous, and it bends. Nothing will top this.' },
    { id: 'pigeon', label: 'A pigeon', line: 'One pigeon walks alongside the whole way, like security.' },
    { id: 'digger', label: 'A digger', line: "A digger digging. You don't leave for some time." },
    { id: 'balloon', label: 'A balloon', line: 'Someone lets go of a balloon. You watch it get small.' },
    { id: 'lady', label: 'Someone stopping to look', line: '"How old?" You tell them. "They go so fast." You nod. Last night did not go fast.' },
  ] },
  { id: 'sea', label: 'The sea', note: 'A proper day out. Pack everything. Then pack it again.', from: 91, open: [8, 20], sights: [
    { id: 'boat', label: 'A boat', line: 'A little boat, going nowhere in particular. You know the feeling.' },
    { id: 'gull', label: 'A gull', line: 'A gull looks at your lunch, then at the baby, then at your lunch.' },
    { id: 'wave', label: 'A wave', line: 'The sea comes up, thinks better of it, and goes back. Again.' },
    { id: 'crab', label: 'A crab', line: 'A crab the size of a coin, absolutely furious with everyone.' },
    { id: 'lighthouse', label: 'A lighthouse', line: 'A light that stays up all night so others can sleep. You salute it.' },
  ] },
];
export const openAt = (p: Place, hour: number) => !p.open || (hour >= p.open[0] && hour < p.open[1]);
export const ALL_SIGHTS = PLACES.flatMap(p => p.sights);

/** See all five things somewhere, and a small wooden one comes home with you. */
export const SOUVENIRS: Record<Place['id'], { id: string; label: string }> = {
  block: { id: 'fox', label: 'a wooden fox' }, park: { id: 'duck', label: 'a wooden duck' }, town: { id: 'bus', label: 'a wooden bus' }, sea: { id: 'lighthouse', label: 'a wooden lighthouse' },
};
export const finished = (p: Place, seen: string[]) => p.sights.every(s => seen.includes(s.id));
export const souvenirs = (seen: string[]) => PLACES.filter(p => finished(p, seen)).map(p => SOUVENIRS[p.id].id);
