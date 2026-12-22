/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Baby, BabyMood, BabyState, DayLog, Milestone, Parent, SimulationEvent, SimulationSettings, UserProfile } from '../types';
import { soundFx } from '../utils/audio';
import { getDevelopmentalStage, SOLIDS_MIN_AGE_DAYS } from '../simulation/engine';
import { getDevelopmentalAgeDays } from '../simulation/clock';
import { describeBaby } from '../simulation/personality';
import { nextLookIn } from '../simulation/lookIn';
import { CareMoment, lampByDefault, Nursery, siblingUp } from '../scene/Nursery';
import { RoomTouch } from '../scene/RoomTouch';
import { answerTouch, Touch, TouchZone } from '../scene/touch';
import { catAt, seasonAt, weatherAt } from '../scene/outside';
import { roomOf } from '../scene/roomStyle';
import { souvenirs } from '../content/outings';
import { siblingSays } from '../content/sibling';
import { cueSentences, readCues } from '../scene/cues';
import { appearanceOf } from '../scene/appearance';
import { collected, keepsakes } from '../scene/keepsakes';
import { CareIcon } from '../scene/CareIcons';
import { VignetteArt } from '../scene/VignetteArt';
import { lifeOf } from '../simulation/life';
import type { LifeMoment } from '../content/moments';
import type { First, FirstKind } from '../simulation/firstDay';
import { CHAPTERS, chapterIndex } from '../simulation/chapters';
import { realDaysUntilAge } from '../simulation/clock';

interface DashboardScreenProps {
  baby: Baby;
  babyState: BabyState;
  parents: Parent[];
  userProfile: UserProfile;
  settings: SimulationSettings;
  recentEvents: SimulationEvent[];
  dayLogs: DayLog[];
  milestones: Milestone[];
  /** Something else has the screen, so the room keeps quiet. */
  covered: boolean;
  /** The other parent, on their own phone. */
  partner?: { name: string; here: boolean; doing: string | null; away: boolean } | null;
  /** What the other parent did since this phone was last open. */
  news?: string | null;
  /** When the player last did something for the baby, or 0. */
  lastCareAt: number;
  moment: CareMoment | null;
  /** What happened after the last bit of care; shown until it fades. */
  result: { text: string; tone: 'good' | 'neutral' | 'bad' } | null;
  /** Something in the parents' own life is waiting. */
  life: LifeMoment | null;
  onLife: () => void;
  /** Being shown round, on the first day only. */
  guide: { done: number; total: number; next: First | null } | null;
  onFirst: (kind: FirstKind) => void;
  onHello: () => void;
  /** A calendar entry for when the baby will probably wake. */
  onRemind: (at: number) => void;
  onCare: (actionType: string) => void;
  onSwitchActiveParent: (parentId: string) => void;
  onResolveEvent: (eventId: string) => void;
  onNavigate: (screen: any) => void;
}

const MOOD_WORDS: Record<BabyMood, string> = {
  sleeping_deep: 'fast asleep', sleeping_light: 'sleeping lightly', drowsy: 'getting sleepy', quiet_alert: 'awake and calm',
  playful: 'happy and wriggly', fussy: 'unsettled', active_crying: 'crying', inconsolable: 'very upset',
};

const DOING: Record<CareMoment, (n: string) => string> = {
  feed: n => `Feeding ${n}. No hurry.`, nurse: n => `Feeding ${n}. No hurry.`, feed_solids: () => 'One very small spoonful.',
  burp: n => `Patting ${n}'s back, gently.`, change_diaper: () => 'Off with the old one, on with a clean one.',
  cuddle: n => `Holding ${n} close and rocking.`, put_to_sleep: () => 'Down on their back, in a clear, flat cot.',
  observe: () => 'Watching for a moment.', parent_break: () => 'Ten minutes, just for you.',
  tummy_time: n => `${n} on their tummy, and you right beside them.`, bathe: () => 'Warm water, one hand always on them.',
};

// The scene already shows these; a banner would give the answer away or say it twice
const SHOWN_BY_THE_ROOM = ['hunger_cue', 'crying_spell', 'night_waking', 'sleep_regression', 'evening_fussiness'];

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  baby, babyState, parents, userProfile, settings, recentEvents, dayLogs, milestones, covered, partner = null, news = null, lastCareAt, moment, result, life, onLife, guide, onFirst, onHello, onRemind,
  onCare, onSwitchActiveParent, onResolveEvent, onNavigate,
}) => {
  const activeParent = parents.find(p => p.id === userProfile.activeParentId) || parents[0];
  const otherParent = userProfile.householdType === 'two_parent' ? parents.find(p => p.id !== activeParent.id) : undefined;
  const ageDays = getDevelopmentalAgeDays(baby);
  const stage = getDevelopmentalStage(ageDays);
  const now = new Date(settings.simulatedTimeMs);
  const cues = readCues(babyState, settings.simulatedTimeMs);
  const pictures = useMemo(() => collected(keepsakes(baby, dayLogs, milestones)).map(k => k.id), [baby, dayLogs, milestones]);

  const notice = recentEvents.find(e => !e.resolved && e.type !== 'away_summary' && !SHOWN_BY_THE_ROOM.includes(e.type));
  const hasCared = lastCareAt > 0;
  // What happened while the app was closed, until the player does something
  const away = recentEvents.find(e => e.type === 'away_summary' && e.timestamp > lastCareAt && settings.simulatedTimeMs - e.timestamp < 30 * 60_000);

  // Recalculated after care and every ten minutes, not every second
  const lookIn = useMemo(
    () => nextLookIn(baby, babyState, parents, activeParent.id, settings),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [babyState.lastFedTimestamp, babyState.lastBurpedTimestamp, babyState.lastDiaperTimestamp, babyState.lastSootherTimestamp, babyState.isSleeping, babyState.mood, activeParent.id, Math.floor(settings.simulatedTimeMs / 600_000)],
  );
  const lookInText = lookIn && new Date(Math.round(lookIn / 600_000) * 600_000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  const first = guide?.next ?? null;
  const nextChapter = CHAPTERS[chapterIndex(ageDays) + 1];
  const daysOff = nextChapter && realDaysUntilAge(baby.developmentalAgeDays ?? 0, nextChapter.from, settings.compressionSchedule);
  const comingUp = nextChapter && `Next: “${nextChapter.title}”, ${daysOff < 1 ? 'within a day' : daysOff < 1.5 ? 'in about a day' : `in about ${Math.round(daysOff)} days`}.`;

  const signs = cueSentences(cues).slice(0, 2).join(' ');
  const upset = ['fussy', 'active_crying', 'inconsolable'].includes(babyState.mood);
  const busy = moment !== null;
  const theirTurn = !moment && partner?.doing ? partner.doing : null;
  const babyAway = Boolean(theirTurn && partner?.away);

  const things: { kind: string; label: string }[] = [
    { kind: 'feed', label: 'Milk' }, { kind: 'burp', label: 'Burp' }, { kind: 'change_diaper', label: 'Nappy' }, { kind: 'cuddle', label: 'Cuddle' }, { kind: 'put_to_sleep', label: 'Cot' },
    { kind: 'bathe', label: 'Bath' },
    { kind: 'play', label: 'Play' }, { kind: 'outing', label: 'Out' },
    ...(ageDays >= SOLIDS_MIN_AGE_DAYS ? [{ kind: 'feed_solids', label: 'Food' }] : []),
    // Once they can sit up, the floor is theirs anyway
    ...(ageDays < 182 ? [{ kind: 'tummy_time', label: 'Tummy' }] : []),
    { kind: 'observe', label: 'Look' }, { kind: 'parent_break', label: 'Break' },
  ];
  // What the player is touching, and what the baby makes of it
  const [touch, setTouch] = useState<Touch | null>(null);
  const [answer, setAnswer] = useState<string | null>(null);
  const [lampOn, setLampOn] = useState<boolean | null>(null);
  const [catLooking, setCatLooking] = useState(false);
  // Which thing the older child says next; 0 until they've been spoken to
  const [hellos, setHellos] = useState(0);
  const [waving, setWaving] = useState(false);
  const song = useSyncExternalStore(soundFx.subscribe, soundFx.playing);
  const hour = now.getHours() + now.getMinutes() / 60;
  const weather = weatherAt(settings.simulatedTimeMs), cat = catAt(settings.simulatedTimeMs);
  const lit = lampOn ?? lampByDefault(hour);
  useEffect(() => {
    if (!touch) return;
    const t = window.setTimeout(() => setTouch(null), 1900);
    return () => window.clearTimeout(t);
  }, [touch]);
  useEffect(() => {
    if (!answer) return;
    const t = window.setTimeout(() => { setAnswer(null); setCatLooking(false); setWaving(false); }, 6000);
    return () => window.clearTimeout(t);
  }, [answer]);
  useEffect(() => { if (moment || result) { setAnswer(null); setTouch(null); } }, [moment, result]);

  const handleTouch = (zone: TouchZone) => {
    if (moment) return;
    onHello();
    const a = answerTouch(zone, baby.name, babyState, stage);
    setTouch({ zone, reaction: a.reaction, key: Date.now() });
    setWaving(false);
    setAnswer(a.text);
    navigator.vibrate?.(a.reaction === 'kick' ? [12, 60, 12] : 12);
    if (a.sound === 'coo') soundFx.playBabyCoo();
    else if (a.sound === 'giggle') soundFx.playGiggle();
    else if (a.sound === 'sigh') soundFx.playSigh();
    else if (a.sound === 'grizzle') soundFx.playGrizzle();
  };

  // The room has its own quiet sound, and a crying baby can be heard in it
  useEffect(() => {
    soundFx.setAmbience(covered ? 'none' : weather === 'rain' ? 'rain' : hour < 5 || hour >= 21 ? 'night' : 'day');
  }, [covered, weather, Math.floor(hour)]);
  useEffect(() => () => { soundFx.setAmbience('none'); soundFx.stopLullaby(); soundFx.hush(); }, []);
  const crying = !covered && !moment && !theirTurn && (babyState.mood === 'active_crying' || babyState.mood === 'inconsolable');
  useEffect(() => {
    if (!crying) { soundFx.hush(); return; }
    const cry = () => { if (document.visibilityState !== 'hidden') soundFx.playCry(babyState.mood === 'inconsolable' ? 0.7 : 0.45, 3.5); };
    const first = window.setTimeout(cry, 900), id = window.setInterval(cry, 9000);
    return () => { window.clearTimeout(first); window.clearInterval(id); };
  }, [crying, babyState.mood]);

  const shelves = [things.slice(0, 6), things.slice(6)];

  return (
    <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-y-auto md:overflow-hidden bg-stone-900 text-stone-100">
      <h2 className="sr-only">{baby.name}'s room</h2>

      {/* The room */}
      <div className="relative flex-1 min-h-[min(15rem,31dvh)] md:min-h-0 overflow-hidden">
        <Nursery
          className="absolute inset-0 w-full h-full"
          look={appearanceOf(baby)} mood={babyState.mood} stage={stage} cues={cues} moment={moment} pictures={pictures}
          hour={hour} touch={touch} lampOn={lampOn} weather={weather} cat={cat} catLooking={catLooking} musicBox={song !== null} toy={lifeOf(baby).moments.toy}
          season={seasonAt(settings.simulatedTimeMs)} room={roomOf(baby)} sill={souvenirs(lifeOf(baby).seen)} sibling={baby.sibling} siblingWaving={waving}
          carer={Math.max(0, parents.findIndex(p => p.id === activeParent.id))} babyAway={babyAway}
        />
        {!moment && !babyAway && (
          <RoomTouch
            name={baby.name} look={appearanceOf(baby)} mood={babyState.mood} stage={stage} cues={cues} touch={touch} carer={Math.max(0, parents.findIndex(p => p.id === activeParent.id))}
            pictures={pictures.length} lampOn={lit} musicOn={song !== null} cat={cat}
            onTouch={handleTouch}
            onLamp={() => { setLampOn(!lit); soundFx.playClick(); }}
            onMusic={() => (song ? soundFx.stopLullaby() : soundFx.startLullaby())}
            sibling={baby.sibling && siblingUp(hour) ? baby.sibling.name : null}
            onSibling={() => { setWaving(true); setAnswer(siblingSays(baby.sibling!.name, baby.name, ageDays, Math.floor(settings.simulatedTimeMs / 86_400_000) + hellos, babyState.isSleeping)); setHellos(n => n + 1); soundFx.playGiggle(); }}
            onCat={() => { setCatLooking(true); setAnswer('The cat from next door. It blinks slowly and stays where it is.'); }}
            onPictures={() => onNavigate('journal')}
          />
        )}
      </div>

      {/* What you notice, and what you can do about it */}
      <div className="shrink-0 md:w-[23rem] lg:w-[25rem] md:overflow-y-auto flex flex-col gap-3 px-4 pt-3 pb-2 md:px-6 md:py-6">
        <div className="min-h-[5.25rem]">
          <p role="status" className="sr-only">{theirTurn ?? `${baby.name} is ${MOOD_WORDS[babyState.mood]}.`}</p>
          {moment ? (
            <p className="font-story text-xl leading-snug text-lamp">{DOING[moment](baby.name)}</p>
          ) : answer ? (
            <p className="font-story text-xl leading-snug text-lamp" role="status">{answer}</p>
          ) : result ? (
            <p aria-hidden="true" className={`font-story text-lg leading-snug ${result.tone === 'bad' ? 'text-rose-200' : 'text-lamp'}`}>{result.text}</p>
          ) : theirTurn ? (
            <p aria-hidden="true" className="font-story text-xl leading-snug">{theirTurn}</p>
          ) : (
            <>
              <p className="font-story text-xl leading-snug">{describeBaby(baby, babyState, stage)}</p>
              {signs && <p className="mt-1.5 text-base leading-snug text-stone-300">{signs}</p>}
              {!hasCared && upset && !guide?.next && <p className="mt-1.5 text-base leading-snug text-lamp">Watch {baby.name}. Touch a cheek, a hand or the tummy to find out more, then try the shelf.</p>}
              {news && <p className="mt-1.5 text-base leading-snug text-stone-300"><strong className="text-stone-100">While you weren't looking:</strong> {news}</p>}
              {away && !news && <p className="mt-1.5 text-base leading-snug text-stone-300"><strong className="text-stone-100">{away.title}:</strong> {away.description}</p>}
              {lookInText && hasCared && !away && !news && (
                <p className="mt-1.5 text-base leading-snug text-stone-300">
                  {babyState.isSleeping ? 'Will probably wake' : 'Will probably want someone'} around {lookInText}.{babyState.isSleeping && ' '}
                  {babyState.isSleeping
                    ? <button type="button" onClick={() => onRemind(Math.round(lookIn! / 600_000) * 600_000)} className="min-h-8 px-3 rounded-full bg-stone-800 hover:bg-stone-700 text-sm font-semibold text-stone-100">Remind me</button>
                    : settings.awayAutopilotEnabled !== false && ' Someone will cover if you close the app.'}
                </p>
              )}
              {babyState.isSleeping && hasCared && !away && !news && comingUp && <p className="mt-1 text-base leading-snug text-stone-300 [@media(max-height:700px)]:hidden">{comingUp}</p>}
            </>
          )}
        </div>

        {babyState.mood === 'inconsolable' && (
          <p className="text-sm leading-snug text-ink bg-lamp rounded-lg px-3.5 py-3">
            With a real baby, if the crying gets too much, put them down safely on their back and step away for a few minutes. Never shake a baby.
          </p>
        )}

        {theirTurn ? null : first && !moment ? (
          <button type="button" onClick={() => (first.kind === 'hello' ? handleTouch('hand') : onFirst(first.kind))} className="w-full min-h-14 rounded-2xl bg-stone-800 hover:bg-stone-700 text-left px-4 py-3">
            <span className="block text-base leading-snug text-stone-300">{first.text}</span>
            <span className="mt-1 flex items-baseline justify-between gap-3"><span className="font-story text-lg font-semibold leading-tight text-lamp [overflow-wrap:anywhere]">{first.label}</span><span className="shrink-0 text-sm text-stone-300">{guide!.done} of {guide!.total} firsts</span></span>
          </button>
        ) : life && hasCared && !moment && (
          <button type="button" onClick={onLife} className="w-full min-h-14 flex items-center gap-3 rounded-2xl overflow-hidden bg-stone-800 hover:bg-stone-700 text-left pr-4">
            <VignetteArt close kind={life.art} className="w-20 h-14 shrink-0" />
            <span className="font-story text-lg font-semibold leading-tight">{life.title}</span>
          </button>
        )}
        <div className="space-y-3.5" role="group" aria-label={`Care for ${baby.name}`}>
          {shelves.map((shelf, i) => (
            <div key={i} className="care-shelf grid grid-cols-6">
              {shelf.map(t => (
                <button
                  key={t.kind}
                  type="button"
                  aria-disabled={busy}
                  onClick={() => { if (!busy) onCare(t.kind); }}
                  className={`care-thing flex flex-col items-center justify-end gap-1 pt-1 min-w-0 rounded-t-lg ${busy ? 'opacity-55' : ''}`}
                >
                  <span className="text-[13px] leading-tight font-semibold text-stone-100 text-center">{t.label}</span>
                  <CareIcon kind={t.kind} />
                </button>
              ))}
            </div>
          ))}
        </div>

        {notice && (
          <div role="alert" className="rounded-lg bg-stone-800 px-4 py-3 text-sm leading-relaxed">
            <p className="font-story text-base font-semibold text-stone-100">{notice.title}</p>
            <p className="text-stone-300">{notice.description}</p>
            <button type="button" onClick={() => onResolveEvent(notice.id)} className="mt-2 min-h-10 px-4 rounded-full bg-stone-700 hover:bg-stone-600 font-semibold">Got it</button>
          </div>
        )}
        <div className="mt-auto flex items-center justify-between gap-3 text-sm">
          <button type="button" onClick={() => onNavigate('parent_status')} className="min-h-11 text-left text-stone-300 hover:text-stone-100 [overflow-wrap:anywhere]">
            <strong className="text-stone-100">{activeParent.name}</strong> is {activeParent.stressLevel > 70 ? 'worn thin' : activeParent.energy < 35 || activeParent.sleepDebtHours > 6 ? 'very tired' : activeParent.stressLevel > 45 ? 'feeling the strain' : 'doing all right'}
          </button>
          {partner ? (
            <button type="button" onClick={() => onNavigate('parent_status')} className="shrink-0 max-w-[50%] min-h-11 flex items-center gap-2 text-stone-300 hover:text-stone-100">
              <span aria-hidden="true" className={`w-2.5 h-2.5 shrink-0 rounded-full ${partner.here ? 'bg-teal-400' : 'border-2 border-stone-400'}`} />
              <span className="truncate">{partner.name} {partner.here ? 'is here too' : "isn't here"}</span>
            </button>
          ) : otherParent && (
            <button type="button" onClick={() => onSwitchActiveParent(otherParent.id)} className="shrink-0 max-w-[50%] min-h-11 px-4 rounded-full bg-stone-800 hover:bg-stone-700 font-semibold text-stone-100 truncate">
              Hand over to {otherParent.name}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
