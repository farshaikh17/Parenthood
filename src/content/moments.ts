/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Baby, Parent, RoomStyle } from '../types';
import { roomOf } from '../scene/roomStyle';
import { lifeOf } from '../simulation/life';
import { weatherAt } from '../scene/outside';

/**
 * LIFE MOMENTS
 * The rest of life carries on around a baby. Each moment is a small decision with no right
 * answer. Some come back later, and the letter at the end remembers them.
 */
export type Vignette = 'phone' | 'door' | 'mugs' | 'toy' | 'moon' | 'bag' | 'sofa' | 'photo' | 'bus' | 'plant' | 'desk' | 'cake' | 'clinic' | 'song' | 'paint' | 'washing' | 'drawing' | 'tent' | 'sunrise' | 'swing' | 'car';
export interface Ctx { n: string; me: string; other: string | null; /** An older child, if there is one. */ sib: string; chose: (id: string) => string | undefined }
interface Choice { id: string; label: string; after: (c: Ctx) => string; stress?: number; energy?: number; confidence?: number; otherStress?: number }
export interface LifeMoment {
  id: string; from: number; until: number; art: Vignette;
  /** Only for two carers, or only for one. */
  home?: 'two' | 'one';
  /** Only if there is an older child. */
  sibling?: true;
  /** Only if an earlier choice was made. */
  follows?: { id: string; choice?: string[] };
  title: string; text: (c: Ctx) => string; choices: Choice[];
  /** Part of the first day, when there's time to look round: doesn't use up the wait before the next one. */
  first?: true;
  /** Plain real-world information shown under the result. */
  note?: string;
}

export const TOYS: Record<string, string> = { rabbit: 'the rabbit', whale: 'the whale', oddity: 'the odd-looking one' };
export const SONGS_SUNG: Record<string, string> = { lullaby: 'the lullaby', chorus: 'that one chorus', advert: 'the sofa advert' };

export const MOMENTS: LifeMoment[] = [
  { id: 'fingers', from: 0, until: 3, art: 'photo', first: true, title: 'Ten of them',
    text: c => `You have counted ${c.n}'s fingers. Ten. You count them again, because nobody is going to stop you.`,
    choices: [
      { id: 'toes', label: 'Do the toes as well', after: () => 'Also ten. One of them is so small it might be a rumour.', stress: -3 },
      { id: 'compare', label: 'Hold your hand next to theirs', after: c => `The whole of ${c.n}'s hand fits on your palm with room for another one.`, stress: -3 },
      { id: 'head', label: 'Smell the top of their head', after: () => 'Nobody can explain that smell. You go back for more.', stress: -4 },
    ] },
  { id: 'nowwhat', from: 0, until: 3, art: 'sofa', first: true, title: 'Now what?',
    text: c => `${c.n} is asleep. The room is quiet. You look round for whoever is in charge.`,
    choices: [
      { id: 'sit', label: 'Sit down', after: () => 'You sit. You had forgotten about sitting. It is tremendous.', energy: 4, stress: -3 },
      { id: 'tidy', label: 'Tidy something', after: () => 'You move a muslin from one chair to another chair. Better.', confidence: 2 },
      { id: 'stare', label: 'Look at the baby', after: c => `You were going to do it for a minute. ${c.n} frowns at something in a dream. Twenty minutes go.`, stress: -5 },
    ] },
  { id: 'tellfirst', from: 0, until: 3, art: 'phone', first: true, title: 'Who hears first?',
    text: () => 'Your phone has been face down since it happened. Out there, nobody knows yet.',
    choices: [
      { id: 'ring', label: 'Ring someone', after: () => 'Neither of you says anything useful for about a minute. It is a very good phone call.', stress: -5 },
      { id: 'photo', label: 'One photo, no words', after: () => 'It goes. Three dots appear at once, then stop, then appear again.', stress: -3 },
      { id: 'nobody', label: 'Nobody, just yet', after: c => `Ten more minutes of being the only people in the world who know about ${c.n}.`, stress: -5 },
    ] },
  { id: 'checking', from: 0, until: 3, art: 'moon', first: true, title: 'Just checking',
    text: () => 'You have come in to make sure they are breathing. This is the fourth time. The other three were fine.',
    choices: [
      { id: 'stay', label: 'Wait for one more breath', after: () => 'There it is. And one for luck.', stress: -4 },
      { id: 'chair', label: 'Bring the chair in here', after: () => 'It was always going to end up in here.', stress: -4 },
      { id: 'go', label: 'Go and lie down', after: () => 'You lie there, listening. Fifth time.', energy: 3 },
    ], note: 'A newborn\'s breathing is often uneven, with short pauses. If a real baby is struggling to breathe, turns blue or grey, or is hard to wake, call emergency services straight away.' },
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
    text: c => `The middle of the night. You are both awake. You both know you are both awake. ${c.other} is breathing the way people breathe when they are pretending.`,
    choices: [
      { id: 'go', label: 'Get up', after: c => `When you come back, ${c.other} says "thank you" into the pillow. So: not asleep, then.`, energy: -6, otherStress: -6 },
      { id: 'nudge', label: 'A gentle nudge', after: c => `${c.other} goes. You lie there listening to them both down the corridor, and don't sleep either.`, energy: 3, otherStress: 4 },
      { id: 'laugh', label: '"I know you\'re awake"', after: () => 'A pause. Then both of you, helpless, laughing into the duvet as quietly as you can.', stress: -8, otherStress: -8 },
    ] },
  { id: 'alone', from: 20, until: 60, art: 'phone', home: 'one', title: 'Everyone else is asleep',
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
    text: c => `${c.n} is asleep. It isn't even late. You and ${c.other} sit on the sofa and look at each other like people meeting on a train.`,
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
    text: () => 'A message, sent at 3:07 in the morning, from someone whose baby is two weeks old. "Does it get easier?"',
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
  // --- Getting through the days
  { id: 'name', from: 2, until: 24, art: 'phone', title: 'Say it again?',
    text: c => `"${c.n}," you say. "Oh!" says the person on the phone, in the voice people use for a coat they wouldn't wear.`,
    choices: [
      { id: 'like', label: '"We like it"', after: c => `And you do. You say it again, for the pleasure of it. ${c.n}.`, confidence: 3 },
      { id: 'story', label: 'Invent a famous great-aunt', after: c => `By the end of the call Great-Aunt ${c.n} has crossed the Atlantic in a rowing boat.`, stress: -6 },
      { id: 'spell', label: 'Spell it, slowly', after: () => 'You will be doing this for years. You find you mind less than you expected.', stress: -1 },
    ] },
  { id: 'paint', from: 6, until: 40, art: 'paint', title: 'Four squares on the wall',
    text: c => `You were going to paint the room before ${c.n} came. ${c.n} came. There are still four sample squares on the wall.`,
    choices: [
      { id: 'mint', label: 'The green', after: c => `It takes one afternoon and three naps. ${c.n} looks at the ceiling, which you didn't paint.`, confidence: 3, energy: -4 },
      { id: 'sun', label: 'The yellow', after: () => 'It looks like morning in there now. Even when it is, in fact, morning, and you wish it were not.', confidence: 3, energy: -4 },
      { id: 'rose', label: 'The pink', after: () => 'It dries darker than the tin. Then lighter. Then you stop looking, and it is lovely.', confidence: 3, energy: -4 },
      { id: 'sky', label: 'The blue', after: () => 'There is a small blue fingerprint on the door frame. It is yours. You leave it there.', confidence: 3, energy: -4 },
    ], note: 'You can change the room whenever you like, in Settings. With a real baby, keep them out of a freshly painted room until it has aired and the smell has gone.' },
  { id: 'washing', from: 9, until: 48, art: 'washing', title: 'Eighteen socks',
    text: () => 'You washed nineteen very small socks. You have counted what came out, twice.',
    choices: [
      { id: 'look', label: 'Search the machine', after: () => 'You find a coin, a hairpin and a sock. It is not one of yours. It is not one of anybody\'s.', stress: 1 },
      { id: 'odd', label: 'Odd socks, from now on', after: c => `${c.n} wears one with ducks and one with stripes. ${c.n} has never looked better.`, stress: -6 },
      { id: 'cat', label: 'Suspect the cat from next door', after: () => 'You hold its gaze through the window. It looks away first.', stress: -4 },
    ] },
  { id: 'shower', from: 11, until: 55, art: 'mugs', title: 'Seven minutes',
    text: c => `${c.n} is asleep in the cot. You could eat, or wash, or sleep. You have time for one, or for deciding.`,
    choices: [
      { id: 'wash', label: 'Wash', after: () => 'You hear crying the whole time. You turn off the water. Silence. You turn it back on. Crying.', stress: -4, energy: 3 },
      { id: 'eat', label: 'Eat, standing up', after: () => 'Toast. Hot toast. You had forgotten that it comes hot.', energy: 7, stress: -3 },
      { id: 'decide', label: 'Decide', after: () => 'You weigh it all up very carefully. Time\'s up.', stress: 2 },
    ] },
  { id: 'baghunt', from: 24, until: 72, art: 'bag', title: 'Leaving the house',
    text: () => 'Nappies, wipes, muslins, spare clothes, a spare for the spare. You have packed for a small expedition. You are going to the corner shop.',
    choices: [
      { id: 'all', label: 'Take everything', after: () => 'You use none of it. You have never felt so prepared for something that didn\'t happen.', confidence: 3, energy: -3 },
      { id: 'light', label: 'Just go', after: () => 'It happens in the queue. All of it. A stranger hands you a whole pack of wipes and says, "Keep it."', stress: 3, confidence: 3 },
      { id: 'shop', label: 'Forget what you went for', after: () => 'You come home with a pineapple. It seemed right at the time.', stress: -5 },
    ] },
  { id: 'elder', from: 30, until: 78, art: 'photo', title: 'The old way of holding',
    text: c => `An older relative takes ${c.n}, tucks them along one arm like a loaf of bread, and carries on talking. ${c.n} goes quiet at once.`,
    choices: [
      { id: 'ask', label: '"Show me that"', after: () => 'They move your elbow an inch. That was all. An inch, and forty years.', confidence: 6 },
      { id: 'watch', label: 'Just watch', after: () => 'You think: somebody held me like that. Possibly that same arm.', stress: -8 },
      { id: 'sit', label: 'Sit down, fast, while you can', after: () => 'When you wake up there is a blanket over you, and somebody has done the washing-up.', energy: 10, stress: -4 },
    ] },
  { id: 'sunrise', from: 44, until: 98, art: 'sunrise', title: 'That time again',
    text: c => `It is very early. You and ${c.n} are at the window. The sky is doing something enormous and pink, and nobody else has got up for it.`,
    choices: [
      { id: 'look', label: 'Watch all of it', after: c => `You never used to see these. You wouldn't have chosen this. ${c.n} leans on you, and looks.`, stress: -8 },
      { id: 'photo', label: 'Take a photo', after: () => 'It comes out as a small orange smear. You keep it, because you know what it was.', stress: -4 },
      { id: 'bed', label: 'Close the curtains. Not today', after: () => 'There\'ll be another tomorrow. You have a feeling you\'ll be up for it.', energy: 4 },
    ] },
  { id: 'clothes', from: 74, until: 122, art: 'washing', title: 'Already too small',
    text: c => `The first thing ${c.n} ever wore doesn't go past their knees. It fitted, you'd swear, on Tuesday.`,
    choices: [
      { id: 'box', label: 'Put it away in a box', after: () => 'You write the date on the lid, so that one day someone can ask what it is.', stress: -3 },
      { id: 'give', label: 'Give it to somebody who needs it', after: () => 'You fold it more carefully than anything you have ever folded.', confidence: 4, stress: -3 },
      { id: 'try', label: 'Try once more', after: c => `One arm. ${c.n} looks at you with great patience. You both know.`, stress: -4 },
    ] },
  { id: 'wet', from: 95, until: 145, art: 'tent', title: 'Nowhere to be',
    text: () => 'It has rained since yesterday. The walls have moved in slightly. There is a great deal of today left.',
    choices: [
      { id: 'tent', label: 'Build a tent out of a sheet', after: c => `It is just a sheet and two chairs. Inside, the light is yellow. ${c.n} stares up at it as if it were a cathedral.`, stress: -9 },
      { id: 'out', label: 'Go out and get wet', after: () => 'You come back soaked and laughing, and it isn\'t even bedtime, but it feels like a week.', stress: -8, energy: -3 },
      { id: 'dance', label: 'Put a record on', after: () => 'Slow at first. By the third song the neighbours have joined in, from the sound of the ceiling.', stress: -8 },
    ] },
  { id: 'through', from: 108, until: 162, art: 'sunrise', title: 'Something is wrong',
    text: () => 'It is light. It is properly morning. Nobody has woken you. You are out of bed before you have finished the thought.',
    choices: [
      { id: 'run', label: 'Run', after: c => `${c.n} is lying in the cot, wide awake, talking to a foot. "Oh, there you are," says the face.`, energy: 10, stress: -6 },
      { id: 'tiptoe', label: 'Go on tiptoe', after: c => `Asleep. Properly asleep. You stand there not knowing what to do with your arms.`, energy: 10, stress: -6 },
      { id: 'tell', label: 'Tell absolutely nobody', after: () => 'If you say it out loud, it won\'t happen again. It doesn\'t happen again for some time anyway.', energy: 9 },
    ], note: 'Some babies sleep long stretches by now and many do not. Both are ordinary, and it isn\'t something you did.' },
  { id: 'voicemail', from: 130, until: 178, art: 'phone', title: 'A message from before',
    text: c => `You find an old voicemail. It's you, the week before ${c.n} was born, asking somebody whether you'd need more than one blanket.`,
    choices: [
      { id: 'laugh', label: 'Laugh until you have to sit down', after: () => 'One blanket. That dear, rested person.', stress: -9 },
      { id: 'answer', label: 'Answer yourself', after: () => '"Yes," you tell the phone. "More than one. And you\'re going to be fine."', confidence: 6, stress: -4 },
      { id: 'keep', label: 'Save it', after: c => `One day you will play it to ${c.n}, who will ask what a voicemail was.`, stress: -4 },
    ] },
  { id: 'cold', from: 158, until: 206, art: 'sofa', title: 'Your turn to be ill',
    text: c => `You have a cold. It is, frankly, a big one. ${c.n} feels terrific.`,
    choices: [
      { id: 'ask', label: 'Ring someone and ask for help', after: c => `They come. They take ${c.n} to look at trees. You lie down and hear absolutely nothing for two hours.`, energy: 12, stress: -8, confidence: 2 },
      { id: 'floor', label: 'Lie on the floor and be climbed on', after: c => `It turns out this is ${c.n}'s favourite game. You are a hill.`, stress: -4 },
      { id: 'on', label: 'Carry on as normal', after: () => 'You put the milk in the cupboard and the cereal in the fridge. By evening it seems quite a good system.', energy: -8, stress: 4 },
    ], note: 'If you are ever too unwell to look after a real baby safely, asking someone else to take over is looking after them.' },
  { id: 'keys', from: 190, until: 238, art: 'toy', title: 'The best toy in the house',
    text: c => `${c.n} has eleven toys. ${c.n} wants the wooden spoon.`,
    choices: [
      { id: 'give', label: 'Hand over the spoon', after: () => 'It is a drum, then a friend, then lunch. You stir the soup with a fork.', stress: -5 },
      { id: 'show', label: 'Demonstrate an actual toy', after: c => `You press all its buttons. You do all its voices. ${c.n} watches you kindly, holding the spoon.`, stress: -4 },
      { id: 'swap', label: 'Offer a second spoon', after: () => 'Two spoons. You have never seen anybody so rich.', stress: -7 },
    ] },
  { id: 'swing', from: 200, until: 252, art: 'swing', title: 'The small swing',
    text: c => `The park has a swing with a seat like a bucket. ${c.n} fits it now. You look round, as if someone might tell you you're too early.`,
    choices: [
      { id: 'low', label: 'The very smallest push', after: c => `Away, and back. Away, and back. Every time, ${c.n} is astonished to find you still here.`, stress: -9 },
      { id: 'front', label: 'Stand in front, and pretend to be hit', after: () => 'You fall over eleven times. Your knees will tell you about it tomorrow. Worth it.', stress: -10, energy: -3 },
      { id: 'other', label: 'Have a go on the big one yourself', after: c => `${c.n} watches from the pram, open-mouthed, as you go up into the sky.`, stress: -9 },
    ] },
  { id: 'phrase', from: 258, until: 308, art: 'door', title: 'Who said that?',
    text: () => '"Because I said so," you say. You stop. That was not your voice. You know exactly whose it was.',
    choices: [
      { id: 'ring', label: 'Ring them up and tell them', after: () => 'There is a very long, very satisfied silence on the line.', stress: -7 },
      { id: 'choose', label: 'Decide what else to keep', after: () => 'The songs. The soup. The hand on the forehead. Not the bit about the car.', confidence: 6 },
      { id: 'laugh', label: 'Say it again, in the full accent', after: c => `${c.n} is delighted. You are, it turns out, very good at it.`, stress: -7 },
    ] },
  { id: 'fridge', from: 326, until: 364, art: 'drawing', title: 'Behind the magnets',
    text: c => `On the fridge, under everything, is a list from the first week. 2:10. 3:40. 5:05. Left side. Wet. Both. It's your handwriting, but only just.`,
    choices: [
      { id: 'keep', label: 'Put it in the book', after: () => 'It is the truest thing anyone wrote all year.', stress: -6, confidence: 4 },
      { id: 'add', label: 'Add one more line', after: c => `You write: "10:15. ${c.n} laughed at a teapot." You put it back.`, stress: -7 },
      { id: 'bin', label: 'Let it go', after: () => 'You don\'t need it. You were there.', confidence: 5 },
    ] },
  // --- What came of earlier choices
  { id: 'friend_back', from: 180, until: 235, art: 'mugs', follows: { id: 'friend', choice: ['write', 'photo'] }, title: 'Your turn to listen',
    text: () => 'The friend you wrote to is at your table. For once the news isn\'t about babies. They have been having a horrible year, and hadn\'t liked to say.',
    choices: [
      { id: 'listen', label: 'Put the kettle on', after: c => `You talk until it's dark. ${c.n} sleeps through it, for once in the right place at the right time.`, stress: -7 },
      { id: 'hold', label: 'Hand them the baby', after: c => `They bury their face in ${c.n}'s neck for a while. ${c.n} permits it.`, stress: -6 },
      { id: 'soon', label: 'Book the next one before they go', after: () => 'Every other Thursday. It goes on the wall, in pen.', stress: -7, confidence: 3 },
    ] },
  { id: 'joan', from: 165, until: 225, art: 'door', home: 'one', follows: { id: 'hour' }, title: 'The neighbour, again',
    text: () => 'Joan from down the hall is outside with a bag of shopping and a lift that doesn\'t work.',
    choices: [
      { id: 'carry', label: 'Carry it all up', after: c => `Four floors, ${c.n} on your front, potatoes in both hands. At the top she says, "Same time next week, then?"`, energy: -4, stress: -6, confidence: 4 },
      { id: 'tea', label: 'Bring her in until it\'s fixed', after: c => `It takes three hours. She teaches ${c.n} a song about a goat.`, stress: -9 },
      { id: 'lift', label: 'Shout at the lift company, on her behalf', after: () => 'You didn\'t know you had that voice. The lift is working by four.', confidence: 7 },
    ] },
  { id: 'leaf', from: 238, until: 298, art: 'plant', follows: { id: 'plant', choice: ['water'] }, title: 'Four leaves',
    text: c => `The plant you watered has four leaves now. ${c.n} is on the way over to it, at speed.`,
    choices: [
      { id: 'up', label: 'Move it somewhere high', after: () => 'It has survived neglect. It shall not fall to enthusiasm.', confidence: 3 },
      { id: 'help', label: 'Let them touch one, with you', after: c => `${c.n} holds the leaf between finger and thumb, and doesn't pull. You both hold your breath.`, stress: -8 },
      { id: 'name', label: 'Give it a name', after: () => 'Kevin. It is a Kevin. You will not be taking questions.', stress: -6 },
    ], note: 'Some house plants are poisonous. With a real baby, check what yours are and keep them out of reach.' },
  { id: 'handed', from: 296, until: 346, art: 'photo', follows: { id: 'clothes', choice: ['give'] }, title: 'You know that cardigan',
    text: c => `Across the park there is a very new baby, wearing something you know every button of.`,
    choices: [
      { id: 'say', label: 'Go and say hello', after: c => `"It brought us luck," you tell them. ${c.n} leans out of the pram for a good look at the person in their clothes.`, stress: -8, confidence: 3 },
      { id: 'watch', label: 'Watch from here', after: () => 'Were they ever that small? You have photographs. You still don\'t believe it.', stress: -7 },
      { id: 'more', label: 'Go home and fill another bag', after: () => 'You keep one thing back. You always were going to keep one thing back.', confidence: 5 },
    ] },
  { id: 'gatecrash', from: 316, until: 362, art: 'door', follows: { id: 'reach', choice: ['gate'] }, title: 'The gate',
    text: c => `Every adult you know has been defeated by that gate. ${c.n} is on the other side of it. You didn't put them there.`,
    choices: [
      { id: 'how', label: '"How did you do that?"', after: c => `${c.n} shows you. It takes them two seconds. You still can't do it.`, stress: -7 },
      { id: 'bolt', label: 'Fit a second catch', after: () => 'You give it a fortnight.', confidence: 3, energy: -2 },
      { id: 'clap', label: 'Applaud', after: c => `${c.n} bows, or falls over. Either way, it is very well done.`, stress: -7 },
    ], note: 'Real babies get past things sooner than anyone expects. Check gates and catches often, and stay close by.' },
  // --- With an older child in the house
  { id: 'sib_meet', from: 0, until: 16, art: 'drawing', sibling: true, title: 'The introduction',
    text: c => `${c.sib} looks at ${c.n} for a long time. "It's very small," they say. "When does it go home?"`,
    choices: [
      { id: 'home', label: '"This is home"', after: c => `${c.sib} thinks about that. Then they go and get a second cup for the bathroom, and put it next to theirs.`, stress: -5 },
      { id: 'hold', label: 'Sit down and hold them both', after: c => `It takes both your arms and most of your lap. ${c.sib} pats ${c.n} like a dog that might be friendly.`, stress: -7 },
      { id: 'was', label: '"You were this small"', after: c => `"I was NOT," says ${c.sib}. You get the book down off the shelf to prove it.`, stress: -6 },
    ], note: 'With real small children, never leave them alone with a new baby, however gentle they are.' },
  { id: 'sib_gift', from: 6, until: 38, art: 'toy', sibling: true, title: 'A present',
    text: c => `${c.sib} has brought ${c.n} a present. It is their best pebble. It is not clear that they are ready to let go of it.`,
    choices: [
      { id: 'shelf', label: 'Put it on the high shelf "for later"', after: c => `"When ${c.n} is five," you both agree. ${c.sib} checks on it every day.`, confidence: 4, stress: -3 },
      { id: 'mind', label: 'Ask them to look after it', after: c => `${c.sib} is now Keeper of the Pebble. There is a special sock for it.`, stress: -6 },
      { id: 'swap', label: 'Say the baby has a present for them, too', after: c => `It's a small wooden train. ${c.sib} looks at ${c.n} with entirely new interest.`, stress: -5 },
    ], note: 'Anything small enough to fit in a baby\'s mouth should be kept well away from a real one.' },
  { id: 'sib_lap', from: 18, until: 58, art: 'sofa', sibling: true, title: 'One lap',
    text: c => `${c.n} is feeding. ${c.sib} needs you. Right now. Because of a trouser.`,
    choices: [
      { id: 'story', label: 'Tell a story with no hands', after: c => `It has a bear in it. The bear also has trouser trouble. ${c.sib} leans on your arm until the end.`, stress: -5 },
      { id: 'after', label: '"You next. I promise"', after: c => `And you do it. The full lap, for ten whole minutes, with ${c.n} put down somewhere safe. ${c.sib} doesn't say anything. They just get heavier.`, stress: -7, confidence: 4 },
      { id: 'cry', label: 'All three of you cry a bit', after: () => 'Then one of you gets the giggles. It wasn\'t the baby.', stress: -6 },
    ] },
  { id: 'sib_help', from: 40, until: 88, art: 'washing', sibling: true, title: 'The assistant',
    text: c => `You asked ${c.sib} to fetch a nappy. ${c.sib} has fetched the nappies. All the nappies.`,
    choices: [
      { id: 'thank', label: 'Thank them very seriously', after: c => `${c.sib} stands up straighter than you knew they could.`, confidence: 4, stress: -5 },
      { id: 'build', label: 'Build something with them', after: c => `It's a castle. ${c.n} is the king. The king needs changing.`, stress: -9 },
      { id: 'count', label: 'Count them back into the drawer', after: () => 'One, two, three, five, eleven. All there.', stress: -5 },
    ] },
  { id: 'sib_rules', from: 78, until: 126, art: 'moon', sibling: true, title: 'Over the monitor',
    text: c => `${c.n} is meant to be asleep. So is ${c.sib}. On the monitor there's a very small voice. "Rule one," it says. "The green cup is mine."`,
    choices: [
      { id: 'listen', label: 'Listen to all the rules', after: () => '"Rule nine. If you\'re scared you can tell me." You have to go and stand in the kitchen.', stress: -10 },
      { id: 'bed', label: 'Go and steer them back to bed', after: c => `"I was only telling them the rules," says ${c.sib}, with dignity.`, stress: -4 },
      { id: 'write', label: 'Write them down', after: () => 'There are fourteen. Rule twelve is only a noise.', stress: -8 },
    ] },
  { id: 'sib_laugh', from: 122, until: 172, art: 'mugs', sibling: true, title: 'The funniest person alive',
    text: c => `You have done the voices. You have done the hat. ${c.n} is polite about it. Then ${c.sib} walks in and says "bum".`,
    choices: [
      { id: 'again', label: '"Say it again"', after: c => `${c.sib} says it again. ${c.n} laughs so hard they get hiccups. You have been replaced.`, stress: -10 },
      { id: 'manners', label: 'Say something about manners', after: () => 'You nearly get to the end of the sentence.', stress: -7 },
      { id: 'try', label: 'Try saying it yourself', after: () => 'Nothing. A cough from the back. It was all in the delivery.', stress: -8 },
    ] },
  { id: 'sib_tower', from: 248, until: 304, art: 'drawing', sibling: true, title: 'A disaster',
    text: c => `${c.sib} built a city. It took all morning. ${c.n} has just crawled through the middle of it.`,
    choices: [
      { id: 'sorry', label: '"That was a really good city"', after: c => `You don't say they're only little. You sit in the ruins together. After a bit, ${c.sib} hands you a block.`, stress: -5, confidence: 5 },
      { id: 'monster', label: 'Ask if the city needed a monster', after: c => `${c.sib} considers it. They rebuild the whole thing, further along, and turn round. "OK, ${c.n}. GO."`, stress: -9 },
      { id: 'table', label: 'Move the city onto the table', after: c => `Planning permission is granted. ${c.n} stands below, holding on to the edge of the known world.`, stress: -4, confidence: 3 },
    ] },
  { id: 'sib_car', from: 298, until: 348, art: 'car', sibling: true, title: 'Both of them',
    text: () => 'They are both asleep in the back of the car. At the same time. You have been home for four minutes. You haven\'t turned round.',
    choices: [
      { id: 'sit', label: 'Stay here with them', after: () => 'You sit in the front seat in the quiet, outside your own house. It is the best hotel you have ever stayed in.', stress: -10, energy: 5 },
      { id: 'look', label: 'Turn round and look', after: c => `${c.sib}'s hand has gone across the gap and got hold of ${c.n}'s sleeve.`, stress: -10 },
      { id: 'carry', label: 'Try to carry them in', after: () => 'One on each shoulder. Nobody wakes. You stand in the hall with your arms still curved, a champion, and there\'s nobody to tell.', confidence: 7, energy: -3 },
    ], note: 'Never leave a real child alone in a car, even for a minute. And move a sleeping baby out of a car seat to a flat cot when you get in.' },
  { id: 'sib_hand', from: 336, until: 366, art: 'photo', sibling: true, title: 'Come on, then',
    text: c => `${c.sib} is holding out both hands. ${c.n} is holding on to the sofa. Neither of them has noticed you in the doorway.`,
    choices: [
      { id: 'still', label: 'Don\'t breathe', after: c => `${c.n} lets go of the sofa. There is a moment with nothing in it. Then ${c.sib} has got them.`, stress: -10 },
      { id: 'film', label: 'Reach for your phone, very slowly', after: () => 'You get the last half-second, and the cheering, which is mostly you.', stress: -8 },
      { id: 'cheer', label: 'Whisper "go on"', after: c => `You aren't sure which of them you mean.`, stress: -9 },
    ] },
];

const GAP_MS = 10 * 3_600_000;

export const contextFor = (baby: Baby, parents: Parent[], activeId: string): Ctx => ({
  n: baby.name, me: (parents.find(p => p.id === activeId) ?? parents[0])?.name ?? 'You',
  other: parents.find(p => p.id !== activeId)?.name ?? null, sib: baby.sibling?.name ?? '', chose: id => lifeOf(baby).moments[id],
});

/** When each moment can happen: hours of the day (from, to), and whether the baby has to be asleep or awake. */
interface When { h?: [number, number]; asleep?: boolean; wet?: true }
const DAY: [number, number] = [8, 20], OUT: [number, number] = [8, 18], ANY: [number, number] = [0, 24];
export const WHEN: Record<string, When> = {
  fingers: { h: ANY, asleep: false }, nowwhat: { h: ANY, asleep: true }, tellfirst: { h: ANY }, checking: { h: ANY, asleep: true },
  visitors: { h: DAY }, toy: { h: DAY }, song: { h: ANY }, tears: { h: ANY }, score: { h: [21, 6] }, alone: { h: [21, 6] }, mirror: { h: ANY },
  clinic: { h: OUT }, evening: { h: [18, 23], asleep: true }, hour: { h: DAY }, laughing: { asleep: false }, work: { h: OUT }, before: { h: ANY },
  mess: { h: [7, 20], asleep: false }, clingy: { asleep: false }, reach: { asleep: false }, lost: { h: OUT }, nursery: { h: OUT }, days: { h: [12, 22] },
  hum: { asleep: false }, other_parent: { h: ANY }, candle: { h: DAY }, name: { h: DAY }, washing: { h: ANY }, shower: { asleep: true }, baghunt: { h: OUT },
  elder: { h: DAY, asleep: false }, sunrise: { h: [5, 8], asleep: false }, wet: { h: [8, 18], wet: true }, through: { h: [6, 10], asleep: true }, voicemail: { h: ANY },
  cold: { asleep: false }, keys: { asleep: false }, swing: { h: OUT, asleep: false }, phrase: { asleep: false }, fridge: { h: ANY }, joan: { h: DAY },
  leaf: { asleep: false }, handed: { h: OUT }, gatecrash: { h: [7, 20], asleep: false },
  sib_meet: { h: DAY }, sib_gift: { h: DAY }, sib_lap: { h: DAY, asleep: false }, sib_help: { h: DAY }, sib_rules: { h: [19, 23], asleep: false },
  sib_laugh: { h: DAY, asleep: false }, sib_tower: { h: DAY, asleep: false }, sib_car: { h: OUT, asleep: true }, sib_hand: { h: DAY, asleep: false },
};
const fitsNow = (m: LifeMoment, now: number, asleep: boolean) => {
  const w = WHEN[m.id] ?? {}, [from, to] = w.h ?? [7, 23], hour = new Date(now).getHours();
  return (from < to ? hour >= from && hour < to : hour >= from || hour < to) && (w.asleep === undefined || w.asleep === asleep) && (!w.wet || weatherAt(now) === 'rain');
};

/** The next thing life has in store, or null. The one that would be missed soonest comes first. */
export function nextMoment(baby: Baby, parents: Parent[], now: number, asleep: boolean): LifeMoment | null {
  const life = lifeOf(baby), age = baby.developmentalAgeDays;
  const waiting = life.lastMomentAt !== undefined && now - life.lastMomentAt < GAP_MS;
  return MOMENTS.filter(m =>
    age >= m.from && age < m.until && !life.moments[m.id] && (!waiting || m.first) && fitsNow(m, now, asleep) &&
    (!m.home || (m.home === 'two') === (parents.length > 1)) && (!m.sibling || baby.sibling) &&
    (!m.follows || (life.moments[m.follows.id] && (!m.follows.choice || m.follows.choice.includes(life.moments[m.follows.id])))),
  ).sort((a, b) => a.until - b.until)[0] ?? null;
}

export function liveMoment(baby: Baby, parents: Parent[], activeId: string, m: LifeMoment, choiceId: string, now: number): { baby: Baby; parents: Parent[]; after: string } {
  const c = m.choices.find(x => x.id === choiceId) ?? m.choices[0], life = lifeOf(baby);
  const clamp = (v: number) => Math.max(0, Math.min(100, v));
  return {
    after: c.after(contextFor(baby, parents, activeId)),
    // Choosing the paint paints the wall
    baby: { ...baby, ...(m.id === 'paint' && { room: { ...roomOf(baby), wall: c.id as RoomStyle['wall'] } }), life: { ...life, moments: { ...life.moments, [m.id]: c.id }, ...(!m.first && { lastMomentAt: now }) } },
    parents: parents.map(p => p.id === activeId
      ? { ...p, stressLevel: clamp(p.stressLevel + (c.stress ?? 0)), energy: clamp(p.energy + (c.energy ?? 0)), confidence: clamp(p.confidence + (c.confidence ?? 0)) }
      : { ...p, stressLevel: clamp(p.stressLevel + (c.otherStress ?? 0)) }),
  };
}
