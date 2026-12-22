/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ArrowLeft, Clock, Expand, Footprints, Music, Send, Shrink, Sun, Volume2, VolumeX, Wind } from 'lucide-react';
import { soundFx, type QuietSound } from '../utils/audio';
import { sendLink } from '../utils/send';
import { seasonAt } from '../scene/outside';
import { randomAppearance, appearanceOf } from '../scene/appearance';
import { roomOf } from '../scene/roomStyle';
import { decodeBackup, RESTORE_KEY } from '../backup/backup';
import { getDevelopmentalStage } from '../simulation/engine';
import { getDevelopmentalAgeDays } from '../simulation/clock';
import { after, BREATH, LIGHT_NAMES, LIGHT_ORDER, lightFor, QUIET_KEY, readPrefs, sceneFrom, SCENES, TIMER_ORDER, type SceneId } from './scenes';
import { SceneArt, type Mark, type OwnBaby } from './art';

const HIDE_AFTER = 6000, FADE = 12;
const round = 'pointer-events-auto grid place-items-center w-12 h-12 rounded-full bg-stone-950/70 text-stone-100 hover:bg-stone-800';
const pill = 'pointer-events-auto shrink-0 min-h-12 px-4 rounded-full flex items-center justify-center gap-2 text-base font-semibold whitespace-nowrap';
const tool = 'pointer-events-auto min-w-0 min-h-14 px-1 rounded-2xl flex flex-col [@media(max-height:480px)]:flex-row [@media(max-height:480px)]:min-h-11 items-center justify-center gap-0.5 text-sm font-semibold whitespace-nowrap';
const stored = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };

/** Only looked at, never changed: if there's a baby on this phone, it's them asleep in the nursery. */
function ownBaby(): OwnBaby {
  try {
    const baby = decodeBackup(stored(RESTORE_KEY) ?? '', false).baby;
    if (baby) return { name: baby.name, look: appearanceOf(baby), stage: getDevelopmentalStage(getDevelopmentalAgeDays(baby)), room: roomOf(baby) };
  } catch { /* somebody else's, then */ }
  return { name: '', look: randomAppearance(), stage: 'newborn' };
}

export const Quiet: React.FC = () => {
  const [prefs] = useState(() => readPrefs(stored(QUIET_KEY)));
  const [id, setId] = useState<SceneId>(() => sceneFrom(location.hash) ?? prefs.scene);
  const [choice, setChoice] = useState(prefs.light);
  const [sound, setSound] = useState(prefs.sound);
  const [minutes, setMinutes] = useState<(typeof TIMER_ORDER)[number]>(0);
  const [over, setOver] = useState(false);
  const [fades, setFades] = useState(0);
  const [breathing, setBreathing] = useState(false);
  const [breath, setBreath] = useState<'in' | 'out'>('out');
  const [bar, setBar] = useState(true);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [said, setSaid] = useState('');
  const [woken, setWoken] = useState(() => navigator.userActivation?.hasBeenActive ?? false);
  const [now, setNow] = useState(() => new Date());
  const [full, setFull] = useState(false);
  const [still] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [moving, setMoving] = useState(!still);
  const [baby] = useState(ownBaby);
  const song = useSyncExternalStore(soundFx.subscribe, soundFx.playing);
  const root = useRef<HTMLDivElement>(null), seats = useRef<HTMLDivElement>(null), hide = useRef<number | undefined>(undefined), count = useRef(0), blind = useRef(false);
  const scene = SCENES.find(s => s.id === id)!, light = lightFor(scene, choice, now.getHours() + now.getMinutes() / 60);

  useEffect(() => { const row = seats.current, on = row?.querySelector<HTMLElement>('[aria-pressed="true"]'); if (row && on) row.scrollLeft = on.offsetLeft - (row.clientWidth - on.clientWidth) / 2; }, [id]);
  useEffect(() => { document.title = `${scene.title} | Parenthood`; }, [scene]);
  useEffect(() => { try { localStorage.setItem(QUIET_KEY, JSON.stringify({ scene: id, light: choice, sound })); } catch { /* it just won't be remembered */ } }, [id, choice, sound]);
  useEffect(() => { const t = window.setInterval(() => setNow(new Date()), 60_000); return () => window.clearInterval(t); }, []);
  // The address always names the scene, so copying it from the bar works too
  useEffect(() => { if (sceneFrom(location.hash) !== id) history.replaceState(null, '', `#${id}`); }, [id]);
  useEffect(() => { const go = () => { const next = sceneFrom(location.hash); if (next) { setId(next); setMarks([]); } }; window.addEventListener('hashchange', go); return () => window.removeEventListener('hashchange', go); }, []);

  useEffect(() => { soundFx.keepPlaying(true); return () => { soundFx.keepPlaying(false); soundFx.setAmbience('none'); soundFx.stopLullaby(); }; }, []);
  // Asked again after a fade, so choosing a longer time brings the sound back
  useEffect(() => { soundFx.setEnabled(sound && !over); }, [sound, over, fades]);
  useEffect(() => { soundFx.setAmbience(over ? 'none' : scene.sound); }, [scene, over]);

  // The screen stays on while you're looking, and is let go when the time is up
  useEffect(() => {
    if (over) return;
    let lock: WakeLockSentinel | undefined, gone = false;
    const hold = () => { if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').then(l => { if (gone) void l.release(); else lock = l; }).catch(() => {}); };
    hold();
    document.addEventListener('visibilitychange', hold);
    return () => { gone = true; document.removeEventListener('visibilitychange', hold); void lock?.release().catch(() => {}); };
  }, [over]);

  useEffect(() => {
    if (!minutes || over) return;
    const ends = Date.now() + minutes * 60_000;
    let fading = false;
    // Checked against the clock: a sleeping phone doesn't count seconds
    const t = window.setInterval(() => {
      const left = ends - Date.now();
      if (left <= FADE * 1000 && !fading) { fading = true; soundFx.fadeAway(Math.max(0.5, left / 1000)); }
      if (left <= 0) { setOver(true); setBreathing(false); }
    }, 1000);
    return () => { window.clearInterval(t); if (fading) setFades(n => n + 1); };
  }, [minutes, over]);

  useEffect(() => {
    if (!breathing) { setBreath('out'); return; }
    let t: number;
    const go = (way: 'in' | 'out') => { setBreath(way); t = window.setTimeout(() => go(way === 'in' ? 'out' : 'in'), BREATH[way]); };
    t = window.setTimeout(() => go('in'), 1200);
    return () => window.clearTimeout(t);
  }, [breathing]);

  const stir = () => {
    setBar(true);
    window.clearTimeout(hide.current);
    hide.current = window.setTimeout(function away() {
      // Somebody using the keyboard can always see where they are
      if (root.current?.querySelector('.quiet-bar :focus-visible')) { hide.current = window.setTimeout(away, HIDE_AFTER); return; }
      setBar(false);
    }, HIDE_AFTER);
  };
  useEffect(() => { stir(); return () => window.clearTimeout(hide.current); }, []);
  useEffect(() => { if (!said) return; const t = window.setTimeout(() => setSaid(''), 5000); return () => window.clearTimeout(t); }, [said]);
  useEffect(() => { const on = () => setFull(Boolean(document.fullscreenElement)); document.addEventListener('fullscreenchange', on); return () => document.removeEventListener('fullscreenchange', on); }, []);

  const touch = (e: React.PointerEvent) => {
    // While the controls are away, a touch is for the scene and never for a button nobody can see
    blind.current = !bar && !over;
    setWoken(true); stir();
    if (over || (!blind.current && (e.target as HTMLElement).closest('button, a'))) return;
    const key = ++count.current, r = root.current!.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (id === 'rain' || (id === 'sea' && y < r.height * 0.45) || (id === 'fire' && y > r.height * 0.7)) return;
    setMarks(m => [...m.slice(-5), { key, x, y }]);
    soundFx.playQuietTouch(scene.sound as QuietSound);
    navigator.vibrate?.(6);
  };
  const pick = (next: SceneId) => { setId(next); setMarks([]); };
  const again = () => { setMinutes(0); setOver(false); stir(); };
  const send = async () => setSaid(await sendLink({ title: scene.title, text: `${scene.title}. ${scene.line}`, url: new URL(`#${id}`, location.href.split('#')[0]).href }));
  const shown = bar && !over;

  return (
    <main ref={root} className={`quiet text-stone-100 ${moving ? 'quiet--moving' : ''} ${shown || over ? '' : 'cursor-none'}`} onPointerDown={touch} onClickCapture={e => { if (blind.current && e.detail > 0) { e.preventDefault(); e.stopPropagation(); } blind.current = false; }} onPointerMove={e => { if (e.pointerType === 'mouse' && (Math.abs(e.movementX) + Math.abs(e.movementY) > 2)) stir(); }} onKeyDown={stir} onFocus={stir}>
      <div className="absolute inset-0" role="img" aria-label={`${scene.title}, moving slowly.`}><SceneArt id={id} light={light} season={seasonAt(now.getTime())} marks={marks} baby={baby} /></div>

      {breathing && !over && (
        <div className="absolute inset-0 grid place-items-center pointer-events-none">
          <div className="relative grid place-items-center w-[min(62vw,46vh)] aspect-square">
            <div className="quiet-breath absolute inset-0 rounded-full bg-lamp/25 border-2 border-lamp/70" style={{ transform: `scale(${breath === 'in' ? 1 : 0.42})`, ['--breath' as string]: `${BREATH[breath]}ms` }} />
            <p className="relative self-end mb-[4%] font-story text-2xl font-bold px-4 py-1 rounded-full bg-stone-950/60">{breath === 'in' ? 'In' : 'Out'}</p>
          </div>
        </div>
      )}

      <div className={`quiet-bar absolute inset-0 flex flex-col justify-between pointer-events-none ${shown ? '' : 'opacity-0'} ${over ? 'invisible' : ''}`} data-shown={shown}>
        <div className="flex items-start gap-2 p-3 pt-[max(.75rem,env(safe-area-inset-top))]">
          <a href="./" className={`${pill} bg-stone-950/70 hover:bg-stone-800`} onClick={() => soundFx.setAmbience('none')}><ArrowLeft className="w-5 h-5" aria-hidden="true" />Parenthood</a>
          <span className="flex-1" />
          <button type="button" className={round} aria-label="Sound" aria-pressed={sound} onClick={() => setSound(s => !s)}>{sound ? <Volume2 className="w-6 h-6" /> : <VolumeX className="w-6 h-6" />}</button>
          {document.fullscreenEnabled && <button type="button" className={round} aria-label="Full screen" aria-pressed={full} onClick={() => { void (full ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}); }}>{full ? <Shrink className="w-6 h-6" /> : <Expand className="w-6 h-6" />}</button>}
          <button type="button" className={round} aria-label="Send this to someone" onClick={send}><Send className="w-5 h-5" /></button>
        </div>
        <div className="bg-gradient-to-t from-stone-950 from-35% via-stone-950/80 via-70% to-transparent pt-20 pb-[max(.9rem,env(safe-area-inset-bottom))] [@media(max-height:480px)]:pt-6">
          <div className="max-w-3xl mx-auto">
            <div className="px-4 pb-3 [text-shadow:0_1px_6px_#0d1030,0_0_2px_#0d1030] [@media(max-height:480px)]:pb-1.5">
              <h1 className="text-3xl font-bold leading-tight [@media(max-height:480px)]:text-xl">{id === 'nursery' && baby.name ? `${baby.name}, asleep at last` : scene.title}</h1>
              <p className="text-base text-stone-200" role="status">{said || (sound && !woken ? 'Tap anywhere for the sound.' : scene.line)}</p>
            </div>
            <div ref={seats} className="flex gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:none]" role="group" aria-label="Where to sit">
              {SCENES.map(s => <button key={s.id} type="button" aria-pressed={s.id === id} onClick={() => pick(s.id)} className={`${pill} ${s.id === id ? 'bg-lamp text-ink' : 'bg-stone-800 hover:bg-stone-700'}`}>{s.short}</button>)}
            </div>
            <div className="grid grid-flow-col auto-cols-fr gap-1.5 px-4 max-w-lg" role="group" aria-label="While you sit">
              <button type="button" aria-pressed={breathing} onClick={() => setBreathing(b => !b)} className={`${tool} ${breathing ? 'bg-stone-100 text-ink' : 'bg-stone-800/80 hover:bg-stone-700'}`}><Wind className="w-5 h-5" aria-hidden="true" />Breathe</button>
              <button type="button" aria-pressed={song !== null} onClick={() => { if (song) soundFx.stopLullaby(); else { setSound(true); soundFx.setEnabled(true); soundFx.startLullaby(); } }} className={`${tool} ${song ? 'bg-stone-100 text-ink' : 'bg-stone-800/80 hover:bg-stone-700'}`}><Music className="w-5 h-5" aria-hidden="true" />Music box</button>
              <button type="button" onClick={() => setMinutes(m => after(TIMER_ORDER, m))} aria-label={minutes ? `Stops after ${minutes} minutes. Change it.` : 'No timer. Set one.'} className={`${tool} ${minutes ? 'bg-stone-100 text-ink' : 'bg-stone-800/80 hover:bg-stone-700'}`}><Clock className="w-5 h-5" aria-hidden="true" />{minutes ? `${minutes} min` : 'Timer'}</button>
              {!scene.always && <button type="button" onClick={() => setChoice(l => after(LIGHT_ORDER, l))} aria-label={`Light: ${LIGHT_NAMES[choice]}. Change it.`} className={`${tool} ${choice !== 'now' ? 'bg-stone-100 text-ink' : 'bg-stone-800/80 hover:bg-stone-700'}`}><Sun className="w-5 h-5" aria-hidden="true" />{choice === 'now' ? 'Light' : LIGHT_NAMES[choice]}</button>}
              {still && <button type="button" aria-pressed={moving} onClick={() => setMoving(m => !m)} className={`${tool} ${moving ? 'bg-stone-100 text-ink' : 'bg-stone-800/80 hover:bg-stone-700'}`}><Footprints className="w-5 h-5" aria-hidden="true" />Movement</button>}
            </div>
          </div>
        </div>
      </div>

      {over && (
        <div className="absolute inset-0 grid place-items-center p-8 text-center bg-stone-950/90 story-in">
          <div className="space-y-5">
            <h1 className="text-3xl font-bold">That's your {minutes} minutes.</h1>
            <p className="text-lg text-stone-300">No hurry. If you fell asleep, that was the idea.</p>
            <div className="flex flex-wrap justify-center gap-3"><button type="button" autoFocus onClick={again} className={`${pill} bg-lamp text-ink`}>Stay a bit longer</button><a href="./" className={`${pill} bg-stone-800`}>Leave</a></div>
          </div>
        </div>
      )}
    </main>
  );
};
