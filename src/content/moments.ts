/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Baby, Parent } from '../types';
import { lifeOf } from '../simulation/life';

/**
 * LIFE MOMENTS
 * The rest of life carries on around a baby. Each moment is a small decision with no right
 * answer. Some come back later, and the letter at the end remembers them.
 */
export type Vignette = 'phone' | 'door' | 'mugs' | 'toy' | 'moon' | 'bag' | 'sofa' | 'photo' | 'bus' | 'plant' | 'desk' | 'cake' | 'clinic' | 'song';
export interface Ctx { n: string; me: string; other: string | null; chose: (id: string) => string | undefined }
interface Choice { id: string; label: string; after: (c: Ctx) => string; stress?: number; energy?: number; confidence?: number; otherStress?: number }
export interface LifeMoment {
  id: string; from: number; until: number; art: Vignette;
  /** Only for two carers, or only for one. */
  home?: 'two' | 'one';
  /** Only if an earlier choice was made. */
  follows?: { id: string; choice?: string[] };
  title: string; text: (c: Ctx) => string; choices: Choice[];
  /** Plain real-world information shown under the result. */
  note?: string;
}

export const TOYS: Record<string, string> = { rabbit: 'the rabbit', whale: 'the whale', oddity: 'the odd-looking one' };
export const SONGS_SUNG: Record<string, string> = { lullaby: 'the lullaby', chorus: 'that one chorus', advert: 'the sofa advert' };

export const MOMENTS: LifeMoment[] = [
  { id: 'looks', from: 0, until: 20, art: 'photo', title: 'Everyone has a view',
    text: c => `You send one photo of ${c.n}. Eleven replies in four minutes, all about who ${c.n} looks like.`,
    choices: [
      { id: 'me', label: 'Me, obviously', after: c => `You look in the mirror, then at ${c.n}. Poor thing. Lucky thing.`, confidence: 2 },
      { id: 'family', label: 'My side of the family', after: () => 'Somebody finds a photograph from decades ago. It is uncanny. Same frown.', stress: -3 },
      { id: 'nobody', label: 'Nobody. A small stranger', after: c => `${c.n} looks like ${c.n}. You're only just being introduced.`, stress: -2 },
    ] },
  { id: 'visitors', from: 1, until: 25, art: 'door', title: 'Can we come and see the baby?',
    text: () => "Everyone would love to pop round. They won't stay long. They always say they won't stay long.",
    choices: [
      { id: 'come', label: 'Let them come', after: c => `The room is full of coats. ${c.n} is passed about like a parcel. Someone cries, and it isn't the baby.`, stress: 5, energy: -6, confidence: 3 },
      { id: 'dinner', label: 'Only if they bring dinner', after: () => 'They laugh. You were not joking. They bring dinner.', stress: -6, energy: 6 },
      { id: 'wait', label: 'Not this week', after: () => 'You type it, delete it, and type it again. Send. The quiet afterwards is lovely.', stress: -5, confidence: 2 },
    ] },
  { id: 'toy', from: 3, until: 35, art: 'toy', title: 'Something in the post',
    text: c => `A soft toy for ${c.n}, from someone you haven't seen in years. What's in the box?`,
    choices: [
      { id: 'rabbit', label: 'A rabbit with long ears', after: c => `It takes up a place on the rug as if it has always lived here. ${c.n} hasn't noticed it yet.` },
      { id: 'whale', label: 'A small blue whale', after: c => `It sits on the rug and smiles at nobody. ${c.n} hasn't noticed it yet.` },
      { id: 'oddity', label: "We don't know what it is", after: () => 'Possibly a bear. Possibly a potato. It has a kind face, wherever that is.' },
    ], note: 'Soft toys stay out of the cot. A clear cot is safest for sleep.' },
  { id: 'song', from: 5, until: 45, art: 'song', title: 'The four a.m. setlist',
    text: c => `It turns out you know the words to almost nothing. But ${c.n} goes quiet when you sing. So you sing.`,
    choices: [
      { id: 'lullaby', label: 'A proper lullaby', after: () => 'You know the first verse. You sing the first verse nineteen times.', stress: -3 },
      { id: 'chorus', label: 'The chorus of something loud, quietly', after: () => 'It was a terrible song when you were sixteen. It is a beautiful one now.', stress: -4 },
      { id: 'advert', label: 'A sofa advert', after: () => "It's the only thing in your head. Terms and conditions apply.", stress: -4 },
    ] },
  { id: 'tears', from: 3, until: 16, art: 'mugs', title: 'For no reason',
    text: () => 'You are crying about a bowl of cereal. The cereal is fine.',
    choices: [
      { id: 'say', label: 'Tell someone', after: c => `${c.other ?? 'Your friend'} doesn't try to fix it. That turns out to be exactly right.`, stress: -9 },
      { id: 'sit', label: 'Sit down and let it happen', after: () => 'It takes about ten minutes. Then you eat the cereal.', stress: -5 },
      { id: 'on', label: 'Get on with things', after: () => 'You fold small clothes very neatly. It comes back later, but smaller.', stress: 2 },
    ], note: "Feeling tearful in the first days is common and usually passes within two weeks. If you're a real parent and low feelings last longer or start later, talk to your doctor, midwife or health visitor. It's common, and it can be treated." },
  { id: 'advice', from: 14, until: 50, art: 'phone', title: 'Have you tried',
    text: c => `Someone with firm opinions and no baby has sent you an article about why ${c.n} isn't sleeping.`,
    choices: [
      { id: 'thanks', label: '"Thanks! Will read"', after: () => "You will not read it. Everyone's happy.", stress: -2 },
      { id: 'read', label: 'Read all of it at 3 a.m.', after: () => 'It contradicts the last one. You now know less than you did.', stress: 6, energy: -5 },
      { id: 'mute', label: 'Mute them for a month', after: () => 'A small button. A great peace.', stress: -7, confidence: 2 },
    ] },
  { id: 'score', from: 20, until: 60, art: 'moon', home: 'two', title: 'Whose turn is it?',
    text: c => `3:12. You are both awake. You both know you are both awake. ${c.other} is breathing the way people breathe when they are pretending.`,
    choices: [
      { id: 'go', label: 'Get up', after: c => `When you come back, ${c.other} says "thank you" into the pillow. So: not asleep, then.`, energy: -6, otherStress: -6 },
      { id: 'nudge', label: 'A gentle nudge', after: c => `${c.other} goes. You lie there listening to them both down the corridor, and don't sleep either.`, energy: 3, otherStress: 4 },
      { id: 'laugh', label: '"I know you\'re awake"', after: () => 'A pause. Then both of you, helpless, laughing into the duvet as quietly as you can.', stress: -8, otherStress: -8 },
    ] },
  { id: 'alone', from: 20, until: 60, art: 'phone', home: 'one', title: 'Three in the morning',
    text: () => 'There is nobody to nudge. Your phone is the only other light in the building.',
    choices: [
      { id: 'group', label: 'Post "anyone up?"', after: () => 'Four replies in a minute. There is a whole city of you.', stress: -8 },
      { id: 'dark', label: 'Put it down and sit in the dark', after: c => `Just the two of you, breathing. ${c.n} doesn't know there's anywhere else to be.`, stress: -5 },
      { id: 'ask', label: 'Ask a friend for one night this week', after: () => '"I thought you\'d never ask." They bring a sleeping bag and earplugs, and only use one of them.', stress: -9, energy: 10 },
    ] },
  { id: 'mirror', from: 28, until: 70, art: 'photo', title: 'A photograph of you',
    text: c => `Someone took a picture of you asleep in a chair with ${c.n} on your chest. You look dreadful. You look happy.`,
    choices: [
      { id: 'keep', label: 'Keep it', after: () => 'You put it somewhere you will find by accident.', confidence: 4, stress: -3 },
      { id: 'send', label: 'Send it to everyone', after: () => 'Eleven hearts and one "is that a sock on your shoulder".', confidence: 3 },
      { id: 'delete', label: 'Delete it, quickly', after: () => 'Then you go into the bin and get it back.', confidence: 2 },
    ], note: 'Falling asleep with a baby on a sofa or armchair is dangerous for a real baby. If you might nod off, put them down in the cot first.' },
  { id: 'friend', from: 35, until: 85, art: 'phone', title: 'The friend who went quiet',
    text: () => "You realise you haven't heard from your closest friend since the birth. Or they haven't heard from you.",
    choices: [
      { id: 'write', label: 'Write first', after: () => '"I didn\'t want to bother you." "Please bother me."', stress: -7 },
      { id: 'photo', label: 'Send a photo of the state of the kitchen', after: () => 'They are at the door within the hour, with a mop and no small talk.', stress: -8, energy: 4 },
      { id: 'later', label: 'Later. When there is a later', after: () => 'You mean it. It goes on the list, under the other lists.', stress: 2 },
    ] },
  { id: 'clinic', from: 50, until: 90, art: 'clinic', title: 'The waiting room',
    text: c => `Another baby in the waiting room is the same age as ${c.n}, and doing something ${c.n} doesn't do yet. The parent mentions it. Twice.`,
    choices: [
      { id: 'nice', label: '"How lovely"', after: () => 'You say it so well you nearly convince yourself.', stress: 2, confidence: 1 },
      { id: 'truth', label: `"Ours doesn't. Is yours sleeping?"`, after: () => 'A silence. Then, very quietly: "No." You swap numbers.', stress: -7, confidence: 3 },
      { id: 'look', label: `Look at your own baby`, after: c => `${c.n} is looking at you. Not at the ceiling, or the light. You.`, stress: -5, confidence: 4 },
    ], note: 'Babies do things at very different times. If something about a real baby worries you, ask. Nobody minds.' },
  { id: 'evening', from: 60, until: 110, art: 'sofa', home: 'two', title: 'An evening',
    text: c => `${c.n} is asleep. It is 8:40. You and ${c.other} sit on the sofa and look at each other like people meeting on a train.`,
    choices: [
      { id: 'talk', label: 'Talk about anything but the baby', after: c => `You last eleven minutes. Then ${c.other} shows you a picture of the baby, who is next door.`, stress: -6, otherStress: -6 },
      { id: 'film', label: 'Put a film on', after: () => 'You are both asleep before the title. It is the best evening in months.', energy: 8, otherStress: -5 },
      { id: 'say', label: 'Say the thing you have been saving up', after: c => `It comes out crooked. ${c.other} hears it anyway. You are on the same side. You had forgotten to say so.`, stress: -9, otherStress: -7 },
    ] },
  { id: 'hour', from: 60, until: 110, art: 'mugs', home: 'one', title: 'An hour',
    text: c => `A neighbour offers to sit with ${c.n} for an hour. "Go and do something for yourself." You can't remember what that was.`,
    choices: [
      { id: 'walk', label: 'Walk with nothing in your hands', after: () => 'Your arms swing. You had forgotten that arms swing.', stress: -9, energy: 4 },
      { id: 'sleep', label: 'Sleep', after: () => 'You wake up not knowing the year. Marvellous.', energy: 12, stress: -5 },
      { id: 'stay', label: 'Stay and have tea with the neighbour', after: () => 'Her name is Joan. She raised three, alone, in this building. She says: ask me anything.', stress: -8, confidence: 5 },
    ] },
  { id: 'plant', from: 80, until: 130, art: 'plant', title: 'The plant',
    text: () => "You notice the big plant in the hall is dead. You're fairly sure it was alive in the spring.",
    choices: [
      { id: 'sorry', label: 'Apologise to it', after: c => `${c.n} finds this extremely funny. So you do it again.`, stress: -4 },
      { id: 'fine', label: 'One living thing at a time', after: () => 'You are allowed to have chosen the right one.', confidence: 4 },
      { id: 'water', label: 'Water it anyway', after: () => 'Three weeks later there is one green leaf. You tell absolutely everyone.', confidence: 3, stress: -3 },
    ] },
  { id: 'laughing', from: 105, until: 150, art: 'sofa', title: 'The laugh',
    text: c => `${c.n} has discovered that sneezing is the funniest thing a person can do.`,
    choices: [
      { id: 'pepper', label: 'Sneeze until you are dizzy', after: () => 'Nobody has ever thought you were this good at anything.', stress: -10 },
      { id: 'record', label: 'Try to film it', after: () => 'You have forty clips of a serious baby, and one of your own foot, with laughing in it.', stress: -6 },
      { id: 'share', label: 'Ring someone so they can hear', after: () => 'There is laughing at both ends of the phone. Nobody says anything for a while.', stress: -8 },
    ] },
  { id: 'work', from: 125, until: 170, art: 'desk', title: 'An email about dates',
    text: () => 'Work would like to know your plans. No pressure. By Friday.',
    choices: [
      { id: 'back', label: 'Back full time', after: () => 'You look forward to it and dread it, about equally, sometimes in the same minute.', confidence: 2 },
      { id: 'part', label: 'Ask for fewer days', after: () => 'You write three drafts. The one you send is the shortest. They say yes.', stress: -4, confidence: 3 },
      { id: 'home', label: 'Stay at home for now', after: () => 'Someone will ask what you do all day. You have started writing it down.', stress: -2 },
    ] },
  { id: 'before', from: 150, until: 190, art: 'photo', title: 'The other life',
    text: () => 'You find a photo from two summers ago. You are out, late, somewhere loud, with no idea.',
    choices: [
      { id: 'miss', label: 'Miss it', after: c => `You can miss that and still not swap. ${c.n} yells from the next room, on cue.`, stress: -4 },
      { id: 'plan', label: 'Book one night out', after: () => 'You are home by ten, and it was wonderful, and you ran the last bit.', stress: -8, energy: -3 },
      { id: 'tell', label: `Tell the baby all about it`, after: c => `${c.n} listens with their whole face. Then tries to eat the photograph.`, stress: -5 },
    ] },
  { id: 'mess', from: 186, until: 230, art: 'mugs', title: 'Lunch',
    text: c => `There is food on ${c.n}, on the floor, on the wall behind you, and in one of your ears.`,
    choices: [
      { id: 'clean', label: 'Clean it all now', after: () => 'You finish. It is time for the next meal.', energy: -5 },
      { id: 'dog', label: 'Wish for a dog', after: () => 'The cat from next door looks in, considers it, and leaves.', stress: -4 },
      { id: 'join', label: 'Eat yours with your hands too', after: c => `${c.n} stares at you with new respect.`, stress: -7 },
    ], note: 'Real babies always need someone with them while they eat.' },
  { id: 'clingy', from: 225, until: 275, art: 'door', title: 'Even the bathroom',
    text: c => `You leave the room. ${c.n} behaves as if you have emigrated.`,
    choices: [
      { id: 'bye', label: 'Say a cheerful goodbye every time', after: c => `"Back in a minute." And you are, every time. ${c.n} starts to believe you.`, confidence: 4 },
      { id: 'sing', label: 'Sing loudly from the other room', after: c => `${c.n} shouts back in the gaps. It's nearly a duet.`, stress: -4 },
      { id: 'carry', label: 'Take them with you', after: () => 'You will never be alone again. For the moment, you find you can live with that.', stress: 1 },
    ], note: 'Reacting when you leave is something most babies do by nine months. It usually means they know exactly who you are.' },
  { id: 'reach', from: 250, until: 295, art: 'plant', title: 'Forty centimetres',
    text: c => `You lie on the floor to see the room the way ${c.n} does. It is all corners and cables.`,
    choices: [
      { id: 'all', label: 'Move everything', after: () => 'The bottom half of the room is empty. The top half is a museum of everything you own.', confidence: 4, energy: -4 },
      { id: 'gate', label: 'Put up a gate', after: () => 'It takes two hours. Every adult who visits climbs over it, badly.', confidence: 3, energy: -3 },
      { id: 'stay', label: 'Stay down there a bit', after: c => `${c.n} arrives, delighted to find you somewhere sensible at last.`, stress: -7 },
    ], note: 'With a real baby on the move: lock away medicines and cleaning products, fix heavy furniture to the wall, and put gates on stairs.' },
  { id: 'lost', from: 262, until: 315, art: 'bus', follows: { id: 'toy' }, title: 'The number 12',
    text: c => `You get off the bus. ${c.n} looks at you. You look at ${c.n}. ${TOYS[c.chose('toy') ?? ''] ?? 'the toy'} is still on the bus.`.replace(/\. t/, '. T'),
    choices: [
      { id: 'run', label: 'Run', after: () => 'You did not know you could still run like that. At the lights, the driver holds it out of the window without a word.', energy: -8, confidence: 5 },
      { id: 'depot', label: 'Ring the depot', after: () => '"Can you describe it?" You describe it for some time. "It\'s sitting on my desk," says the voice. "We\'ve given it a hat."', stress: -3 },
      { id: 'poster', label: 'Put up a poster', after: () => 'It has a drawing on it. By evening there is a bag on your doorstep, and no note.', stress: -4 },
    ] },
  { id: 'nursery', from: 278, until: 325, art: 'bag', follows: { id: 'work', choice: ['back', 'part'] }, title: 'The first morning',
    text: c => `A peg with a picture of a snail on it, and ${c.n}'s name. You hand over the bag. Then you have to hand over ${c.n}.`,
    choices: [
      { id: 'quick', label: 'Quick and cheerful', after: () => 'You wave, you smile, you turn the corner. Then you sit down on a wall.', stress: 4, confidence: 3 },
      { id: 'linger', label: 'Just five more minutes', after: () => 'The staff have seen this before. "We\'ll ring you," they say, kindly steering you out.', stress: 5 },
      { id: 'photo', label: 'Ask them to send a photo', after: c => `It arrives at 9:14. ${c.n}, sitting in a tray of oats, having the time of their life.`, stress: -6 },
    ] },
  { id: 'days', from: 278, until: 325, art: 'mugs', follows: { id: 'work', choice: ['home'] }, title: 'What do you do all day?',
    text: () => 'Somebody finally asks it. At a party. Holding a very small sandwich.',
    choices: [
      { id: 'list', label: 'Tell them, in order', after: () => 'You get as far as ten in the morning. They have put the sandwich down.', confidence: 6 },
      { id: 'joke', label: '"Mostly I look for a sock"', after: () => "It gets a laugh. It's also true.", stress: -4 },
      { id: 'hand', label: 'Hand them the baby', after: c => `${c.n} takes the sandwich.`, stress: -7, confidence: 3 },
    ] },
  { id: 'hum', from: 300, until: 345, art: 'song', follows: { id: 'song' }, title: 'You know this one',
    text: c => `${c.n} is sitting on the floor, rocking a little, making a noise. It takes you a moment. It's ${SONGS_SUNG[c.chose('song') ?? ''] ?? 'your song'}. From the four a.m.s.`,
    choices: [
      { id: 'join', label: 'Join in', after: () => 'You both know the first verse.', stress: -10 },
      { id: 'listen', label: "Don't move. Listen", after: () => 'All those nights you thought nobody was listening.', stress: -9 },
      { id: 'cry', label: 'Oh, no. Tears', after: c => `${c.n} pats your face, hard, with a sticky hand.`, stress: -8 },
    ] },
  { id: 'argue', from: 305, until: 350, art: 'sofa', home: 'two', title: 'The dishwasher',
    text: c => `You and ${c.other} are arguing about the dishwasher. It is not about the dishwasher.`,
    choices: [
      { id: 'tired', label: '"I\'m just so tired"', after: c => `"Me too," says ${c.other}. That was the whole argument.`, stress: -8, otherStress: -8 },
      { id: 'stack', label: 'Stack it your way, in silence', after: c => `Later you find ${c.other} has restacked it. You laugh, which you had not planned.`, stress: -2 },
      { id: 'look', label: 'Look at the baby', after: c => `${c.n}, in the doorway, clapping. You both take a bow.`, stress: -7, otherStress: -7 },
    ] },
  { id: 'other_parent', from: 318, until: 360, art: 'phone', title: 'Somebody new',
    text: () => 'A message, 3:07 a.m., from someone whose baby is two weeks old. "Does it get easier?"',
    choices: [
      { id: 'yes', label: '"Yes"', after: () => 'You look at the word for a while. You check whether it is true. It is.', confidence: 6 },
      { id: 'different', label: '"It gets different"', after: () => '"OK," they write. Then: "Are you up too?" You are. You stay up a bit longer.', confidence: 5 },
      { id: 'come', label: '"I\'ll bring dinner tomorrow"', after: c => c.chose('visitors') === 'dinner' ? 'Somebody did that for you once. You made them.' : 'You remember what you would have given for that, back then.', confidence: 6, stress: -4 },
    ] },
  { id: 'candle', from: 345, until: 366, art: 'cake', title: 'One candle',
    text: c => `You are in a shop, holding a packet of candles. There are twenty-four in it. You need one. You think about the other twenty-three.`,
    choices: [
      { id: 'save', label: 'Keep the rest somewhere safe', after: () => 'They go in the drawer with the hospital bracelet.', stress: -5 },
      { id: 'all', label: 'Plan to use the lot', after: () => 'One for every night you thought you could not. It is not nearly enough candles.', stress: -4 },
      { id: 'cry', label: 'Stand there for a bit', after: () => 'The person on the till has clearly seen this before. "Which one\'s yours, then?" they say. "First?"', stress: -6 },
    ] },
];

const GAP_MS = 10 * 3_600_000;

export const contextFor = (baby: Baby, parents: Parent[], activeId: string): Ctx => ({
  n: baby.name, me: (parents.find(p => p.id === activeId) ?? parents[0])?.name ?? 'You',
  other: parents.find(p => p.id !== activeId)?.name ?? null, chose: id => lifeOf(baby).moments[id],
});

/** The next thing life has in store, or null. The one that would be missed soonest comes first. */
export function nextMoment(baby: Baby, parents: Parent[], now: number): LifeMoment | null {
  const life = lifeOf(baby), age = baby.developmentalAgeDays;
  if (life.lastMomentAt !== undefined && now - life.lastMomentAt < GAP_MS) return null;
  return MOMENTS.filter(m =>
    age >= m.from && age < m.until && !life.moments[m.id] &&
    (!m.home || (m.home === 'two') === (parents.length > 1)) &&
    (!m.follows || (life.moments[m.follows.id] && (!m.follows.choice || m.follows.choice.includes(life.moments[m.follows.id])))),
  ).sort((a, b) => a.until - b.until)[0] ?? null;
}

export function liveMoment(baby: Baby, parents: Parent[], activeId: string, m: LifeMoment, choiceId: string, now: number): { baby: Baby; parents: Parent[]; after: string } {
  const c = m.choices.find(x => x.id === choiceId) ?? m.choices[0], life = lifeOf(baby);
  const clamp = (v: number) => Math.max(0, Math.min(100, v));
  return {
    after: c.after(contextFor(baby, parents, activeId)),
    baby: { ...baby, life: { ...life, moments: { ...life.moments, [m.id]: c.id }, lastMomentAt: now } },
    parents: parents.map(p => p.id === activeId
      ? { ...p, stressLevel: clamp(p.stressLevel + (c.stress ?? 0)), energy: clamp(p.energy + (c.energy ?? 0)), confidence: clamp(p.confidence + (c.confidence ?? 0)) }
      : { ...p, stressLevel: clamp(p.stressLevel + (c.otherStress ?? 0)) }),
  };
}
