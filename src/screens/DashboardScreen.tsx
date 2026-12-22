/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo } from 'react';
import { Baby, BabyMood, BabyState, DayLog, Milestone, Parent, SimulationEvent, SimulationSettings, UserProfile } from '../types';
import { soundFx } from '../utils/audio';
import { getDevelopmentalStage, SOLIDS_MIN_AGE_DAYS } from '../simulation/engine';
import { getDevelopmentalAgeDays } from '../simulation/clock';
import { describeBaby } from '../simulation/personality';
import { nextLookIn } from '../simulation/lookIn';
import { CareMoment, Nursery } from '../scene/Nursery';
import { cueSentences, readCues } from '../scene/cues';
import { appearanceOf } from '../scene/appearance';
import { collected, keepsakes } from '../scene/keepsakes';
import { CareIcon } from '../scene/CareIcons';

interface DashboardScreenProps {
  baby: Baby;
  babyState: BabyState;
  parents: Parent[];
  userProfile: UserProfile;
  settings: SimulationSettings;
  recentEvents: SimulationEvent[];
  dayLogs: DayLog[];
  milestones: Milestone[];
  /** When the player last did something for the baby, or 0. */
  lastCareAt: number;
  moment: CareMoment | null;
  /** What happened after the last bit of care; shown until it fades. */
  result: { text: string; tone: 'good' | 'neutral' | 'bad' } | null;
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
  baby, babyState, parents, userProfile, settings, recentEvents, dayLogs, milestones, lastCareAt, moment, result,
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

  const signs = cueSentences(cues).slice(0, 2).join(' ');
  const upset = ['fussy', 'active_crying', 'inconsolable'].includes(babyState.mood);
  const busy = moment !== null;

  const things: { kind: string; label: string }[] = [
    { kind: 'feed', label: 'Milk' }, { kind: 'burp', label: 'Burp' }, { kind: 'change_diaper', label: 'Nappy' }, { kind: 'cuddle', label: 'Cuddle' }, { kind: 'put_to_sleep', label: 'Cot' },
    { kind: 'observe', label: 'Look' }, { kind: 'tummy_time', label: 'Tummy' }, { kind: 'bathe', label: 'Bath' }, { kind: 'parent_break', label: 'Break' },
    ...(ageDays >= SOLIDS_MIN_AGE_DAYS ? [{ kind: 'feed_solids', label: 'Solids' }] : []),
  ];
  const shelves = [things.slice(0, 5), things.slice(5)];

  return (
    <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-y-auto md:overflow-hidden bg-stone-900 text-stone-100">
      <h2 className="sr-only">{baby.name}'s room</h2>

      {/* The room */}
      <div className="relative flex-1 min-h-[min(15rem,31dvh)] md:min-h-0 overflow-hidden">
        <Nursery
          className="absolute inset-0 w-full h-full"
          look={appearanceOf(baby)} mood={babyState.mood} stage={stage} cues={cues} moment={moment} pictures={pictures}
          hour={now.getHours() + now.getMinutes() / 60}
          carer={Math.max(0, parents.findIndex(p => p.id === activeParent.id))}
        />
        <button
          type="button"
          onClick={() => (upset ? soundFx.playHeartbeat() : soundFx.playBabyCoo())}
          aria-label={`${baby.name} is ${MOOD_WORDS[babyState.mood]}. ${signs} Play a gentle sound.`}
          className="absolute left-1/2 -translate-x-1/2 bottom-[8%] h-[58%] aspect-[3/4] rounded-[45%] cursor-pointer"
        />
        {pictures.length > 0 && (
          <button type="button" onClick={() => onNavigate('journal')} aria-label={`Pictures on the wall: ${pictures.length}. Open the book.`} className="absolute top-[4%] left-1/2 right-0 md:right-[15%] h-[22%] cursor-pointer" />
        )}
      </div>

      {/* What you notice, and what you can do about it */}
      <div className="shrink-0 md:w-[23rem] lg:w-[25rem] md:overflow-y-auto flex flex-col gap-3 px-4 pt-3 pb-2 md:px-6 md:py-6">
        <div className="min-h-[5.25rem]">
          <p role="status" className="sr-only">{baby.name} is {MOOD_WORDS[babyState.mood]}.</p>
          {moment ? (
            <p className="font-story text-xl leading-snug text-lamp">{DOING[moment](baby.name)}</p>
          ) : result ? (
            <p aria-hidden="true" className={`font-story text-lg leading-snug ${result.tone === 'bad' ? 'text-rose-200' : 'text-lamp'}`}>{result.text}</p>
          ) : (
            <>
              <p className="font-story text-xl leading-snug">{describeBaby(baby, babyState, stage)}</p>
              {signs && <p className="mt-1.5 text-base leading-snug text-stone-300">{signs}</p>}
              {!hasCared && upset && <p className="mt-1.5 text-base leading-snug text-lamp">Watch {baby.name}, then try something from the shelf.</p>}
              {away && <p className="mt-1.5 text-base leading-snug text-stone-300"><strong className="text-stone-100">{away.title}:</strong> {away.description}</p>}
              {lookInText && hasCared && !away && (
                <p className="mt-1.5 text-base leading-snug text-stone-300">
                  {babyState.isSleeping ? 'Will probably wake' : 'Will probably want someone'} around {lookInText}.
                  {settings.awayAutopilotEnabled !== false && ' Someone will cover if you close the app.'}
                </p>
              )}
            </>
          )}
        </div>

        {babyState.mood === 'inconsolable' && (
          <p className="text-sm leading-snug text-ink bg-lamp rounded-lg px-3.5 py-3">
            With a real baby, if the crying gets too much, put them down safely on their back and step away for a few minutes. Never shake a baby.
          </p>
        )}

        <div className="space-y-3.5" role="group" aria-label={`Care for ${baby.name}`}>
          {shelves.map((shelf, i) => (
            <div key={i} className="care-shelf grid grid-cols-5">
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
          {otherParent && (
            <button type="button" onClick={() => onSwitchActiveParent(otherParent.id)} className="shrink-0 max-w-[50%] min-h-11 px-4 rounded-full bg-stone-800 hover:bg-stone-700 font-semibold text-stone-100 truncate">
              Hand over to {otherParent.name}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
