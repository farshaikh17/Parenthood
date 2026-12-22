/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  AppScreen, 
  Baby, 
  BabyState, 
  CareActionRecord, 
  DayLog,
  JournalEntry, 
  Milestone, 
  Parent, 
  ScoreReport, 
  SimulationEvent, 
  SimulationSettings, 
  UserProfile 
} from './types';
import { recordTickEvents, SimulationEngine } from './simulation/engine';
import { isNightAt } from './simulation/sleep';
import { notNow } from './simulation/pacing';
import { firstDay, firstKey, FirstKind } from './simulation/firstDay';
import { download, reminderFile } from './utils/reminder';
import { TellUs } from './components/TellUs';
import { flushSync } from 'react-dom';
import { Together } from './components/Together';
import { JoinScreen } from './screens/JoinScreen';
import { SharedLink, type LinkStatus, type Said } from './share/link';
import { theyDid } from './share/merge';
import { newSecret } from './share/secret';
import { clearShare, readBase, readShare, TOGETHER_SOCKET, TOGETHER_URL, writeShare, type Share } from './share/store';
import { busyWith, elsewhere } from './share/words';
import { runAwayCatchup } from './simulation/autopilot';
import { formatDevelopmentalAge, getCareDayNumber, getDevelopmentalAgeDays, isJourneyComplete } from './simulation/clock';
import { autoJournalEntry } from './simulation/report';
import { acknowledgeEvent, applyCareEventOutcomes } from './simulation/eventOutcomes';
import { accumulateAction, accumulateTickAcrossDays } from './simulation/dayLog';
import { Disclaimer } from './components/Disclaimer';
import { 
  loadSavedAppData, 
  resetAppStorage, 
  getDefaultSettings,
  normalizeSimulationTiming,
  type AppSavedData,
} from './simulation/storage';
import { INITIAL_MILESTONES } from './simulation/initialData';
import { soundFx } from './utils/audio';
import { NightAlert } from './components/NightAlert';
import { ensurePersonality } from './simulation/personality';

import { AppShell } from './components/AppShell';
import { TopAppBar, BottomNavigationBar } from './components/Navigation';
import { CareSheet, needsSheet } from './components/CareSheet';
import { KeepsakeDialog } from './components/KeepsakeDialog';
import { HoldScene } from './components/HoldScene';
import { Arrival } from './components/Arrival';
import { ChapterCard } from './components/ChapterCard';
import { LifeMomentCard } from './components/LifeMomentCard';
import { OutingScene } from './components/OutingScene';
import { PlayScene, type Game } from './components/PlayScene';
import { Birthday } from './components/Birthday';
import { BookShelf } from './components/BookShelf';
import { PLACES, type Place } from './content/outings';
import { liveMoment, nextMoment, type LifeMoment } from './content/moments';
import { buildLetter, signature } from './simulation/letter';
import { lifeOf } from './simulation/life';
import { makeBook, readShelf, withBooks, writeShelf, type ShelfBook } from './simulation/shelf';
import { seasonAt, weatherAt } from './scene/outside';
import { RoomChoices } from './components/RoomChoices';
import type { CareMoment } from './scene/Nursery';
import { collected, keepsakes, type Keepsake } from './scene/keepsakes';
import { chapterIndex } from './simulation/chapters';
import { isLifeNote, isPictureNote, pictureNote, withLifeNote, withPictureNote } from './simulation/notes';

import { WelcomeScreen } from './screens/WelcomeScreen';
import { CarersScreen, type Carers } from './screens/CarersScreen';
import { CreateBabyScreen } from './screens/CreateBabyScreen';
import { DashboardScreen } from './screens/DashboardScreen';
import { NeedsStatusScreen } from './screens/NeedsStatusScreen';
import { ParentStatusScreen } from './screens/ParentStatusScreen';
import { EventHistoryScreen } from './screens/EventHistoryScreen';
import { BookTab, JournalScreen } from './screens/JournalScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { JourneyReportScreen } from './screens/JourneyReportScreen';
import { BackupControls } from './backup/BackupControls';
import { decodeBackup, encodeBackup, persistRestore, RESTORE_KEY, writeRestoredSave } from './backup/backup';

// Load saved data and apply the away policy (bounded autopilot catch-up). See simulation/autopilot.ts.
function getInitialDataWithCatchup() {
  let restoredRaw: string | null = null;
  let restoreWarning = '';
  let loaded: AppSavedData | null = null;
  try {
    restoredRaw = localStorage.getItem(RESTORE_KEY);
    if (restoredRaw !== null) loaded = decodeBackup(restoredRaw, false);
  } catch {
    restoreWarning = 'The restored save could not be opened. Restore another backup or reload before continuing.';
  }
  loaded ??= loadSavedAppData();
  if (!loaded.baby || !loaded.babyState) return { ...loaded, restoredRaw, restoreWarning, picturesSeen: [] as string[], chapterSeen: 0 };
  // Taken before the catch-up, so a first that happened while away still gets its moment
  const picturesSeen = collected(keepsakes(loaded.baby, loaded.dayLogs, loaded.milestones)).map(k => k.id);
  const chapterSeen = chapterIndex(getDevelopmentalAgeDays(loaded.baby));
  // With two phones, ask first: the other parent may have been here all along
  if (sharedAtStart()) return { ...loaded, restoredRaw, restoreWarning, picturesSeen, chapterSeen };
  const now = Date.now();
  const result = runAwayCatchup(
    {
      baby: loaded.baby,
      babyState: loaded.babyState,
      parents: loaded.parents,
      userProfile: loaded.userProfile,
      settings: loaded.settings,
      events: loaded.events,
      actionRecords: loaded.actionRecords,
      milestones: loaded.milestones,
      dayLogs: loaded.dayLogs,
    },
    now
  );
  return {
    ...loaded,
    restoredRaw,
    restoreWarning,
    baby: result.baby,
    babyState: result.babyState,
    parents: result.parents,
    settings: { ...result.settings, lastRealTimestampMs: now },
    events: result.events,
    actionRecords: result.actionRecords,
    milestones: result.milestones,
    dayLogs: result.dayLogs,
    picturesSeen,
    chapterSeen,
  };
}

/** Reading storage can throw when the browser blocks it; the shelf is then simply empty. */
const localStorageOrNone = (): Pick<Storage, 'getItem'> => ({ getItem: key => { try { return localStorage.getItem(key); } catch { return null; } } });

const sharedAtStart = (): Share | null => { try { return TOGETHER_URL ? readShare(localStorage) : null; } catch { return null; } };
/** How long to wait for word from the other phone before carrying on alone. */
const SETTLE_MS = 5000;
/** An opened invitation. The code is taken out of the address at once. */
function invitation(): string {
  if (!TOGETHER_URL || !/^#join=/i.test(location.hash)) return '';
  const text = location.hash;
  history.replaceState(null, '', location.pathname + location.search);
  return text;
}

/** How often background tick changes are written when the player does nothing. */
const TICK_SAVE_INTERVAL_MS = 15_000;

/** How long a bit of care plays out in the room before its result lands. */
const CARE_MOMENT_MS = 2200;

const SCREEN_TITLES: Partial<Record<AppScreen, string>> = {
  carers: "Who's looking after them?",
  create_baby: 'Meet your baby',
  join: 'Join in',
  needs_status: 'About your baby',
  parent_status: 'Parents',
  event_history: 'Timeline',
  journal: 'The book',
  settings: 'Settings',
  journey_report: 'Journey report',
};

const isMain = (s: AppScreen) => ['dashboard', 'needs_status', 'parent_status', 'event_history', 'journal', 'settings'].includes(s);

export default function App() {
  // Load local persistent storage data with continuity catch-up
  const [initialData] = useState(getInitialDataWithCatchup);
  const restoredRawRef = useRef(initialData.restoredRaw);
  const mainRef = useRef<HTMLElement>(null);
  const firstScreenRef = useRef(true);
  const restoredUnreadable = useRef(Boolean(initialData.restoreWarning));
  const [saveWarning, setSaveWarning] = useState(initialData.restoreWarning);

  const [userProfile, setUserProfile] = useState<UserProfile | null>(initialData.userProfile);
  const [baby, setBaby] = useState<Baby | null>(initialData.baby);
  const [babyState, setBabyState] = useState<BabyState | null>(initialData.babyState);
  const [parents, setParents] = useState<Parent[]>(initialData.parents);
  const [settings, setSettings] = useState<SimulationSettings>(initialData.settings);
  const [actionRecords, setActionRecords] = useState<CareActionRecord[]>(initialData.actionRecords);
  const [events, setEvents] = useState<SimulationEvent[]>(initialData.events);
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>(initialData.journalEntries);
  const [milestones, setMilestones] = useState<Milestone[]>(initialData.milestones);
  const [dayLogs, setDayLogs] = useState<DayLog[]>(initialData.dayLogs);

  // Two phones, one baby
  const [invite, setInvite] = useState(invitation);
  const [share, setShare] = useState<Share | null>(() => (initialData.baby ? sharedAtStart() : null));
  const [settling, setSettling] = useState(() => share !== null);
  const [slow, setSlow] = useState(false);
  const [linkStatus, setLinkStatus] = useState<LinkStatus>('connecting');
  const [peers, setPeers] = useState(0);
  const [said, setSaid] = useState<(Said & { at: number }) | null>(null);
  const [news, setNews] = useState<string | null>(null);
  const link = useRef<SharedLink | null>(null);
  const settlingRef = useRef(settling);
  const seenAt = useRef(initialData.settings.simulatedTimeMs);
  const baseRef = useRef<AppSavedData | null>(null);

  // Active Screen state
  const [currentScreen, setCurrentScreen] = useState<AppScreen>(
    () => (invite ? 'join' : initialData.baby ? 'dashboard' : 'welcome')
  );

  // Each screen gets its own document title, and keyboard / screen-reader focus moves to the new screen's heading
  useEffect(() => {
    document.title = currentScreen === 'dashboard' || currentScreen === 'welcome'
      ? 'Parenthood | A Free Baby-Care Simulator'
      : `${SCREEN_TITLES[currentScreen] ?? 'Parenthood'} | Parenthood`;
    if (firstScreenRef.current) { firstScreenRef.current = false; return; }
    const headings: HTMLElement[] = mainRef.current ? Array.from(mainRef.current.querySelectorAll<HTMLElement>('h1, h2')) : [];
    const heading = headings.find(h => h.offsetParent !== null);
    if (heading) {
      heading.tabIndex = -1;
      heading.focus();
    }
  }, [currentScreen]);

  // Action Modal state
  const [activeActionModal, setActiveActionModal] = useState<string | null>(null);
  // Care that is playing out in the room right now
  const [moment, setMoment] = useState<CareMoment | null>(null);
  const momentTimer = useRef<number | undefined>(undefined);
  const performRef = useRef<(actionType: string, params?: any) => string | undefined>(() => undefined);
  useEffect(() => () => window.clearTimeout(momentTimer.current), []);
  // Firsts already shown; a new one opens its picture
  const picturesSeen = useRef(new Set(initialData.picturesSeen));
  const [newPicture, setNewPicture] = useState<{ id: string; others: number } | null>(null);
  // The baby is in the player's arms, being rocked
  const [holding, setHolding] = useState<{ result: string | null } | null>(null);
  const [arriving, setArriving] = useState(false);
  const [playing, setPlaying] = useState<Game | null>(null);
  const [outing, setOuting] = useState<Place | null>(null);
  const [living, setLiving] = useState<LifeMoment | null>(null);
  const [birthday, setBirthday] = useState(false);
  const [shelf, setShelf] = useState<ShelfBook[]>(() => readShelf(localStorageOrNone()));
  const chapterSeen = useRef(initialData.chapterSeen);
  const [newChapter, setNewChapter] = useState<number | null>(null);
  // Short-lived feedback after an action ("what happened after I did it?")
  const [feedback, setFeedback] = useState<{ text: string; tone: 'good' | 'neutral' | 'bad' } | null>(null);
  // M7: the baby-monitor overlay (dark screen + crying, needs hidden until you "go to" the baby)
  const [nightAlert, setNightAlert] = useState<{ atMs: number } | null>(null);

  useEffect(() => {
    if (!feedback) return;
    const t = setTimeout(() => setFeedback(null), 7000);
    return () => clearTimeout(t);
  }, [feedback]);

  // Sync sound setting to audio synthesizer
  useEffect(() => {
    soundFx.setEnabled(settings.soundEffectsEnabled);
  }, [settings.soundEffectsEnabled]);
  useEffect(() => { if (baby) soundFx.setVoice(baby.id + baby.name); }, [baby?.id, baby?.name]);

  const snapshot: AppSavedData = {
    userProfile, baby, babyState, parents, settings, actionRecords, events, journalEntries, milestones, dayLogs,
  };

  const latest = useRef(snapshot);
  latest.current = snapshot;

  // Commit one complete playable journey before removing any old keys. Loading can
  // still read the previous format when this first write is denied or interrupted.
  // Writes happen at once for anything the player did (actions, events, notes, settings),
  // but the every-second tick drift is batched: at most every TICK_SAVE_INTERVAL_MS, plus when
  // the page is hidden or closed. Anything lost to a crash is re-simulated by away catch-up on reload.
  const saveNowRef = useRef<() => void>(() => {});
  const lastSaveAtRef = useRef(0);
  const lastSaveKeyRef = useRef<unknown[]>([]);
  useEffect(() => {
    if (restoredUnreadable.current || !baby || !babyState || !userProfile?.onboardingCompleted) {
      saveNowRef.current = () => {};
      return;
    }
    const writeSave = () => {
      const save: AppSavedData = {
        userProfile,
        baby,
        babyState,
        parents,
        settings,
        actionRecords,
        events,
        journalEntries,
        milestones,
        dayLogs,
      };
      try {
        const previous = restoredRawRef.current;
        if (localStorage.getItem(RESTORE_KEY) !== previous) {
          setSaveWarning('The saved simulation changed in another tab. Reload to continue from that save.');
          return;
        }
        restoredRawRef.current = writeRestoredSave(localStorage, previous, save);
        if (previous === null) {
          // Each removal is safe after the commit; if cleanup is interrupted the
          // one-key snapshot remains authoritative. Reset removes either format.
          try { resetAppStorage(); } catch { /* Keep the committed snapshot. */ }
        }
        setSaveWarning('');
      } catch {
        setSaveWarning('The browser could not save recent changes. Keep this tab open and download a backup from Settings.');
      }
      lastSaveAtRef.current = Date.now();
    };
    saveNowRef.current = writeSave;
    const { simulatedTimeMs: _t, lastRealTimestampMs: _r, ...playerSettings } = settings;
    const saveKey: unknown[] = [
      userProfile, actionRecords, events, journalEntries,
      milestones.filter(m => m.unlocked).length, JSON.stringify(playerSettings), baby.name, JSON.stringify([baby.room, baby.life]),
    ];
    const playerChange = saveKey.some((v, i) => v !== lastSaveKeyRef.current[i]);
    lastSaveKeyRef.current = saveKey;
    if (playerChange || Date.now() - lastSaveAtRef.current >= TICK_SAVE_INTERVAL_MS) writeSave();
    if (playerChange) link.current?.changed();
  }, [userProfile, baby, babyState, parents, settings, actionRecords, events, journalEntries, milestones, dayLogs]);

  // Flush the latest state when the page is hidden or closed
  useEffect(() => {
    const flush = () => saveNowRef.current();
    const onVisibility = () => { if (document.visibilityState === 'hidden') flush(); };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Main Simulation Loop Timer (Runs every 1 second)
  useEffect(() => {
    if (!baby || !babyState || settings.isPaused || settling) return;

    const interval = setInterval(() => {
      // A hidden tab is handled by the away policy on return, never by throttled 1-second ticks.
      if (document.visibilityState === 'hidden') return;
      const now = Date.now();
      const elapsedMs = now - (settings.lastRealTimestampMs ?? now - 1000);
      if (elapsedMs < 0) {
        // Do not run the simulation backwards or wait hours for the wall clock to recover.
        setSettings(prev => ({ ...prev, lastRealTimestampMs: now }));
        return;
      }
      if (elapsedMs === 0) return;
      if (link.current && !link.current.running()) {
        // The other phone is letting time pass. Here only the clock moves until it sends word.
        // After a long gap even the clock waits: if no word comes, this phone works the gap out itself.
        if (elapsedMs > 60_000) return;
        setSettings(prev => ({ ...prev, simulatedTimeMs: prev.simulatedTimeMs + elapsedMs, lastRealTimestampMs: now }));
        return;
      }
      if (elapsedMs >= 3000) {
        const result = runAwayCatchup(
          { baby, babyState, parents, userProfile, settings, events, actionRecords, milestones, dayLogs, shared: share !== null },
          now
        );
        applyCatchup(result);
        return;
      }
      const deltaSimMs = elapsedMs * settings.timeSpeed;
      const activeParentId = userProfile?.activeParentId || parents[0]?.id || 'parent_primary';

      const result = SimulationEngine.tick(
        baby,
        babyState,
        parents,
        activeParentId,
        settings,
        deltaSimMs,
        events,
        milestones
      );

      setDayLogs(prev => accumulateTickAcrossDays(prev, baby.birthTimestamp, settings.simulatedTimeMs, deltaSimMs, babyState, result.nextState, result.nextParents, result.newEvents));

      setBaby(result.nextBaby);
      setBabyState(result.nextState);
      setParents(result.nextParents);
      setSettings(prev => ({ 
        ...prev, 
        simulatedTimeMs: prev.simulatedTimeMs + deltaSimMs,
        lastRealTimestampMs: now,
      }));

      if (result.newEvents.length > 0) {
        setEvents(prev => recordTickEvents(result.newEvents, prev));
        if (result.newEvents.some(e => e.severity === 'urgent' || e.severity === 'warning')) {
          soundFx.playAlert();
        }
        const nightWake = result.newEvents.find(e => e.type === 'night_waking' || e.type === 'sleep_regression');
        if (nightWake && settings.nighttimeAlertsEnabled) {
          setNightAlert({ atMs: Date.now() });
        }
      }

      setMilestones(result.updatedMilestones);
    }, 1000);

    return () => clearInterval(interval);
  }, [baby, babyState, parents, settings, events, actionRecords, milestones, dayLogs, userProfile, settling, share]);

  // At the end of every care day, write a factual journal entry automatically (no AI, no invention)
  useEffect(() => {
    if (!baby || settling || (link.current && !link.current.running())) return;
    const today = getCareDayNumber(baby, settings);
    const missing = dayLogs.filter(d => d.dayNumber < today && !journalEntries.some(j => j.dayNumber === d.dayNumber && !isPictureNote(j) && !isLifeNote(j)));
    if (missing.length === 0) return;
    const entries = missing.map(d => autoJournalEntry(baby, d.dayNumber, d, baby.birthTimestamp + (d.dayNumber + 1) * 86400000, milestones, events));
    setJournalEntries(prev => [...entries.reverse(), ...prev]);
  }, [baby, settings.simulatedTimeMs, dayLogs, journalEntries, milestones, events, settling]);

  function applyCatchup(result: ReturnType<typeof runAwayCatchup>) {
    if (result.processedSimMs > 0) {
      setBaby(result.baby);
      setBabyState(result.babyState);
      setParents(result.parents);
      setSettings(result.settings);
      setEvents(result.events);
      setActionRecords(result.actionRecords);
      setMilestones(result.milestones);
      setDayLogs(result.dayLogs);
    }
  }

  // When the tab is hidden and shown again, run the away policy so a long background pause behaves like closing the app
  useEffect(() => {
    if (share) return; // Two phones: see below
    const onVisible = () => {
      if (!baby || !babyState) return;
      if (document.visibilityState === 'hidden') return;
      const now = Date.now();
      const result = runAwayCatchup(
        { baby, babyState, parents, userProfile, settings, events, actionRecords, milestones, dayLogs },
        now
      );
      applyCatchup(result);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [baby, babyState, parents, userProfile, settings, events, actionRecords, milestones, dayLogs, share]);

  // ---- Two phones, one baby ----
  const wait = (on: boolean) => { settlingRef.current = on; setSettling(on); };
  function settle(alone: boolean) {
    if (!settlingRef.current) return;
    const s = latest.current;
    const told = s.userProfile && s.baby ? theyDid(s.actionRecords, seenAt.current, s.userProfile.activeParentId, s.parents, s.baby.name) : null;
    flushSync(() => {
      if (alone && s.baby && s.babyState) applyCatchup(runAwayCatchup({ ...s, baby: s.baby, babyState: s.babyState, shared: true }, Date.now()));
      setNews(told);
      wait(false);
    });
  }
  /** Takes in a newer copy, and mentions anything the other parent did just now. */
  function adopt(next: AppSavedData, before: AppSavedData, company: boolean) {
    const now = Date.now();
    // Word from an open phone is about this moment. An older copy is caught up from its own time.
    const fresh = company && Math.abs(now - (next.settings.lastRealTimestampMs ?? now)) < 60_000;
    const settings = fresh ? { ...next.settings, lastRealTimestampMs: now } : next.settings;
    flushSync(() => {
      setUserProfile(next.userProfile); setBaby(next.baby); setBabyState(next.babyState); setParents(next.parents); setSettings(settings);
      setActionRecords(next.actionRecords); setEvents(next.events); setJournalEntries(next.journalEntries); setMilestones(next.milestones); setDayLogs(next.dayLogs);
      if (settlingRef.current) return;
      const had = new Set(before.actionRecords.map(r => r.id));
      const told = theyDid(next.actionRecords.filter(r => !had.has(r.id)), 0, next.userProfile!.activeParentId, next.parents, next.baby!.name);
      if (told) { setNews(null); setFeedback({ text: told, tone: 'neutral' }); }
      const knew = new Set(before.events.map(e => e.id));
      if (settings.nighttimeAlertsEnabled && next.events.some(e => !knew.has(e.id) && (e.type === 'night_waking' || e.type === 'sleep_regression'))) setNightAlert({ atMs: now });
    });
  }
  const secret = share?.secret;
  useEffect(() => {
    if (!secret || !share) return;
    let company = false;
    const forget = () => { clearShare(localStorage); setShare(null); setPeers(0); setSaid(null); };
    const l = new SharedLink(secret, share.v, share.v ? baseRef.current ?? readBase(localStorage) : null, {
      get: () => latest.current,
      set: (save, before) => adopt(save, before, company),
      settled: alone => { company = !alone; settle(alone); },
      status: s => {
        setLinkStatus(s);
        if (s === 'ended') { settle(true); forget(); setFeedback({ text: `Sharing has stopped. This phone keeps its own ${latest.current.baby?.name ?? 'baby'}.`, tone: 'neutral' }); }
        else if (s === 'unreadable') settle(true);
      },
      peers: n => { company = n > 0; setPeers(n); if (!n) setSaid(null); },
      said: s => setSaid({ ...s, at: Date.now() }),
      agreed: (v, save) => { try { writeShare(localStorage, { secret, v }, save); } catch { /* the save warning covers a full phone */ } },
    }, TOGETHER_SOCKET, share.v === 0);
    link.current = l;
    let late: number | undefined, showing: number | undefined;
    const begin = () => {
      if (settlingRef.current) {
        late = window.setTimeout(() => settle(true), SETTLE_MS);
        showing = window.setTimeout(() => setSlow(true), 500);
      }
      l.start();
    };
    const onVisibility = () => {
      window.clearTimeout(late); window.clearTimeout(showing);
      if (document.visibilityState === 'hidden') { seenAt.current = latest.current.settings.simulatedTimeMs; void l.rest(); return; }
      wait(true);
      begin();
    };
    const online = () => l.hurry();
    const leaving = () => { void l.rest(); };
    if (document.visibilityState !== 'hidden') begin();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', leaving);
    window.addEventListener('online', online);
    return () => {
      window.clearTimeout(late); window.clearTimeout(showing);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', leaving);
      window.removeEventListener('online', online);
      l.leave();
      if (link.current === l) link.current = null;
    };
    // One link for as long as the secret stays the same; it reads the latest state through refs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secret]);
  useEffect(() => { if (!settling) setSlow(false); }, [settling]);

  const startSharing = (name?: string) => {
    if (!userProfile || !baby) return;
    if (parents.length < 2) {
      if (!name) return;
      setParents(prev => [{ ...prev[0], role: 'primary' }, { id: 'parent_partner', name, role: 'secondary', workStatus: 'full_time', sleepDebtHours: 0, stressLevel: 20, confidence: 55, knowledgeScore: 45, energy: 95 }]);
      setUserProfile({ ...userProfile, householdType: 'two_parent', partnerName: name });
    }
    // Two phones can't run at different speeds
    updateSettings({ developerMode: false });
    const next = { secret: newSecret(), v: 0 };
    try { writeShare(localStorage, next); } catch { setFeedback({ text: "This browser wouldn't save the invitation.", tone: 'bad' }); return; }
    baseRef.current = null;
    setLinkStatus('connecting');
    setShare(next);
  };
  const stopSharing = () => {
    if (!link.current?.end()) return false;
    clearShare(localStorage); setShare(null); setSaid(null); setPeers(0);
    return true;
  };
  const joinBaby = (code: string, v: number, save: AppSavedData, me: string) => {
    if (baby) {
      const next = withBooks(shelf, [makeBook(baby, parents, dayLogs, milestones, journalEntries)]);
      if (!next) throw new Error('The shelf is full. Throw a book away before joining.');
      writeShelf(localStorage, next); setShelf(next);
      link.current?.leave();
    }
    const joined: AppSavedData = {
      ...save, userProfile: { ...save.userProfile!, activeParentId: me },
      settings: { ...settings, developerMode: false, timeSpeed: 1, isPaused: false, difficulty: save.settings.difficulty, awayAutopilotEnabled: save.settings.awayAutopilotEnabled, simulatedTimeMs: save.settings.simulatedTimeMs, lastRealTimestampMs: save.settings.lastRealTimestampMs, compressionSchedule: save.settings.compressionSchedule },
    };
    writeShare(localStorage, { secret: code, v }, save);
    baseRef.current = save;
    picturesSeen.current = new Set(collected(keepsakes(save.baby!, save.dayLogs, save.milestones)).map(k => k.id));
    chapterSeen.current = chapterIndex(getDevelopmentalAgeDays(save.baby!));
    seenAt.current = Date.now() + 86_400_000; // Nothing before this counts as news
    window.clearTimeout(momentTimer.current); setMoment(null); setHolding(null); setPlaying(null); setOuting(null); setLiving(null); setNightAlert(null); setNewPicture(null); setNewChapter(null); setActiveActionModal(null);
    setUserProfile(joined.userProfile); setBaby(joined.baby); setBabyState(joined.babyState); setParents(joined.parents); setSettings(joined.settings);
    setActionRecords(joined.actionRecords); setEvents(joined.events); setJournalEntries(joined.journalEntries); setMilestones(joined.milestones); setDayLogs(joined.dayLogs);
    wait(true); setInvite(''); setLinkStatus('connecting'); setShare({ secret: code, v });
    navigator.storage?.persist?.().catch(() => {});
    setCurrentScreen('dashboard');
  };

  const updateSettings = (newSettings: Partial<SimulationSettings>) => {
    setSettings(prev => {
      const next = normalizeSimulationTiming({ ...prev, ...newSettings });
      if (next.isPaused !== prev.isPaused || next.timeSpeed !== prev.timeSpeed) {
        // Time spent paused must never be counted on resume.
        next.lastRealTimestampMs = Date.now();
      }
      return next;
    });
  };

  // Calculate score report
  const scoreReport: ScoreReport = babyState && userProfile ? SimulationEngine.calculateScore(
    babyState,
    parents,
    actionRecords,
    events,
    userProfile
  ) : {
    babyWellbeingScore: 85,
    parentWellbeingScore: 80,
    parentingConfidenceScore: 70,
    relationshipScore: 85,
    overallCareScore: 80,
    responsivenessRatePercent: 95,
    totalInteractions: actionRecords.length,
    nighttimeWakingsHandled: 0,
  };

  // Handlers for Onboarding Flow
  const [newBaby, setNewBaby] = useState<Baby | null>(null);
  const handleBabyChosen = (chosen: Baby) => {
    setNewBaby(chosen);
    setCurrentScreen('carers');
  };

  const handleArrival = (carers: Carers) => {
    if (!newBaby) return;
    // Ask the browser to keep this site's storage (helps on iOS Safari, which can clear unused sites' data).
    // Requested here, on a user action, because some browsers show a prompt. Failure changes nothing.
    navigator.storage?.persist?.().catch(() => {});
    // The story opens with a baby who needs something: hungry, a little tired, and not yet crying
    const initialBabyState: BabyState = {
      hunger: 74,
      sleepiness: 42,
      diaperSoiled: 22,
      diaperType: 'wet',
      gasDiscomfort: 5,
      comfort: 69,
      energy: 70,
      isSleeping: false,
      sleepMinutesElapsed: 0,
      awakeMinutesElapsed: 35,
      healthState: 'healthy',
      mood: 'fussy',
      lastFedTimestamp: Date.now() - (150 * 60 * 1000),
      lastDiaperTimestamp: Date.now() - (100 * 60 * 1000),
      lastBurpedTimestamp: Date.now() - (140 * 60 * 1000),
      lastSootherTimestamp: Date.now() - (30 * 60 * 1000),
      lastTummyTimeTimestamp: Date.now() - (120 * 60 * 1000),
      cryingMinutesContinuous: 0,
    };

    setBaby({ ...newBaby, birthTimestamp: Date.now() });
    setBabyState(initialBabyState);
    setParents(carers.parents);
    setUserProfile({
      id: `user_${Date.now()}`,
      motivation: 'curious_adult',
      householdType: carers.householdType,
      primaryParentName: carers.parents[0].name,
      partnerName: carers.parents[1]?.name,
      onboardingCompleted: true,
      activeParentId: carers.parents[0].id,
      createdAt: Date.now(),
    });
    setSettings(prev => ({ ...prev, difficulty: carers.difficulty, nighttimeAlertsEnabled: carers.nighttimeAlerts, simulatedTimeMs: Date.now(), lastRealTimestampMs: Date.now(), isPaused: false }));
    chapterSeen.current = 0;
    setCurrentScreen('dashboard');
    setArriving(true);
  };

  // Care Action Handler
  const handlePerformAction = (actionType: string, params?: any) => {
    if (!baby || !babyState) return;
    setNews(null);

    const activeParentId = userProfile?.activeParentId || parents[0]?.id || 'parent_primary';
    const result = SimulationEngine.applyAction(
      actionType,
      baby,
      babyState,
      parents,
      activeParentId,
      settings,
      params
    );

    setBabyState(result.nextState);
    setParents(result.nextParents);
    setBaby(result.nextBaby);
    setActionRecords(prev => [result.record, ...prev]);
    setDayLogs(prev => accumulateAction(prev, getCareDayNumber(baby, settings), result.record));

    setEvents(prev => applyCareEventOutcomes(prev, babyState, result.nextState, result.record));

    setFeedback({
      text: result.feedbackMessage,
      tone: result.record.effectiveness === 'excellent' ? 'good' : result.record.effectiveness === 'ineffective' ? 'bad' : 'neutral'
    });
    if (result.record.effectiveness !== 'ineffective') {
      if (actionType === 'burp') soundFx.playBurp(); else if (actionType !== 'cuddle') soundFx.playSuccessChime();
    }
    return result.feedbackMessage;
  };

  // The timer below must act on the latest state, not on the state when care began
  performRef.current = handlePerformAction;
  const startCare = (actionType: string, params?: any) => {
    if (moment) return;
    if (actionType === 'play' || actionType === 'outing') {
      setActiveActionModal(null);
      setNightAlert(null);
      setCurrentScreen('dashboard');
      if (actionType === 'play') setPlaying(params.choice);
      else setOuting(PLACES.find(p => p.id === params.choice) ?? PLACES[0]);
      return;
    }
    soundFx.playCare((actionType === 'feed' && params?.method === 'nursing' ? 'nurse' : actionType) as CareMoment);
    setActiveActionModal(null);
    setFeedback(null);
    setNightAlert(null);
    setCurrentScreen('dashboard');
    setMoment((actionType === 'feed' && params?.method === 'nursing' ? 'nurse' : actionType) as CareMoment);
    momentTimer.current = window.setTimeout(() => {
      setMoment(null);
      performRef.current(actionType, params);
    }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 1200 : CARE_MOMENT_MS);
  };
  const requestCare = (actionType: string) => {
    if (!baby || !babyState || settling) return;
    if (theirTurn && actionType !== 'parent_break') { setFeedback({ text: `${theirTurn} Give them a minute.`, tone: 'neutral' }); return; }
    const why = notNow(actionType, { baby, state: babyState, records: actionRecords, now: settings.simulatedTimeMs, parentId: userProfile?.activeParentId ?? parents[0]?.id ?? '' });
    if (why) { setFeedback({ text: why, tone: 'neutral' }); return; }
    if (actionType === 'cuddle') {
      if (moment) return;
      setFeedback(null);
      setNightAlert(null);
      setCurrentScreen('dashboard');
      setHolding({ result: null });
    } else if (needsSheet(actionType)) setActiveActionModal(actionType);
    else startCare(actionType);
  };
  const holdCounts = () => { if (holding) setHolding({ result: performRef.current('cuddle') ?? '' }); };
  const endHold = (cot: boolean) => {
    // However short, being held counts for something
    if (!cot && holding && holding.result === null) performRef.current('cuddle', { brief: true });
    setHolding(null);
    if (cot) startCare('put_to_sleep', { fromArms: true });
  };
  const chooseInLife = (m: LifeMoment, choice: string) => {
    if (!baby) return '';
    const activeId = userProfile?.activeParentId || parents[0]?.id || 'parent_primary';
    const r = liveMoment(baby, parents, activeId, m, choice, settings.simulatedTimeMs);
    setBaby(r.baby);
    setParents(r.parents);
    setJournalEntries(prev => withLifeNote(prev, m, m.choices.find(c => c.id === choice)?.label ?? '', r.after, getCareDayNumber(baby, settings), dayLogs, new Date(settings.simulatedTimeMs).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })));
    return r.after;
  };
  const [bookTab, setBookTab] = useState<BookTab>('pictures');
  const guide = baby && babyState ? firstDay(baby, babyState, actionRecords, settings.simulatedTimeMs, isNightAt(settings.simulatedTimeMs)) : null;
  const rememberFirst = (kind: FirstKind) => setBaby(prev => prev && { ...prev, life: { ...lifeOf(prev), moments: { ...lifeOf(prev).moments, [firstKey(kind)]: 'done' } } });
  const takeFirst = (kind: FirstKind) => {
    if (kind === 'page') { rememberFirst(kind); setBookTab('journal'); setCurrentScreen('journal'); }
    else if (kind === 'room') { rememberFirst(kind); setCurrentScreen('settings'); }
    else if (kind !== 'hello') requestCare(kind);
  };
  const endBirthday = () => {
    setBirthday(false);
    setBaby(prev => prev && { ...prev, life: { ...lifeOf(prev), moments: { ...lifeOf(prev).moments, birthday: 'kept' } } });
  };
  const other = share ? parents.find(p => p.id !== userProfile?.activeParentId) : undefined;
  const theirDoing = share && peers > 0 && said && Date.now() - said.at < 20_000 ? said.doing : null;
  const theirTurn = other && baby ? busyWith(theirDoing, other.name, baby.name) : null;
  const doing = moment ?? (holding ? 'cuddle' : playing ? 'play' : outing ? 'outing' : null);
  useEffect(() => { if (share && userProfile) link.current?.say({ who: userProfile.activeParentId, doing }); }, [doing, share, userProfile?.activeParentId]);
  const covered = Boolean(slow || holding || arriving || playing || outing || living || birthday || newChapter !== null || newPicture || nightAlert);

  // A first of any kind: open its picture once the room is quiet
  useEffect(() => {
    if (!baby || moment || activeActionModal || covered) return;
    const fresh = collected(keepsakes(baby, dayLogs, milestones)).filter(k => !picturesSeen.current.has(k.id));
    if (!fresh.length) return;
    const t = window.setTimeout(() => {
      fresh.forEach(k => picturesSeen.current.add(k.id));
      setNewPicture({ id: fresh[fresh.length - 1].id, others: fresh.length - 1 });
    }, 3500);
    return () => window.clearTimeout(t);
    // Keyed on what has been collected, so the every-second tick doesn't restart the wait
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baby ? collected(keepsakes(baby, dayLogs, milestones)).length : 0, moment, activeActionModal, covered]);

  // A new chapter, once nothing else is happening
  const chapter = baby ? chapterIndex(getDevelopmentalAgeDays(baby)) : 0;
  useEffect(() => {
    if (!baby || chapter <= chapterSeen.current || moment || activeActionModal || covered || currentScreen !== 'dashboard') return;
    const t = window.setTimeout(() => { chapterSeen.current = chapter; setNewChapter(chapter); }, 1200);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapter, moment, activeActionModal, covered, currentScreen]);

  // The phone's back button goes back to the room, not out of the app
  useEffect(() => {
    const back = () => { setFeedback(null); setCurrentScreen(s => (isMain(s) || s === 'journey_report' ? 'dashboard' : s === 'carers' ? 'create_baby' : s === 'join' && latest.current.baby ? 'dashboard' : 'welcome')); };
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, []);
  useEffect(() => {
    const home = currentScreen === 'dashboard' || currentScreen === 'welcome';
    if (!home && !history.state?.away) history.pushState({ away: true }, '');
    else if (home && history.state?.away) history.replaceState(null, '');
  }, [currentScreen]);

  const handlePictureNote = (k: Keepsake & { day: number }, text: string) =>
    setJournalEntries(prev => withPictureNote(prev, k, text, dayLogs, new Date(settings.simulatedTimeMs).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })));

  // Switch Active Caregiver in Two-Parent Mode
  const handleSwitchActiveParent = (parentId: string) => {
    setUserProfile(prev => prev ? { ...prev, activeParentId: parentId } : null);
    soundFx.playSuccessChime();
  };

  // Resolve Event
  const handleResolveEvent = (eventId: string) => {
    setEvents(prev => prev.map(e => e.id === eventId ? acknowledgeEvent(e) : e));
  };

  const handleExportBackup = () => {
    const content = encodeBackup({ ...snapshot, ...(shelf.length && { shelf }) });
    download(content, 'application/json', `parenthood-backup-${new Date().toISOString().slice(0, 10)}.json`);
  };

  const handleRestoreBackup = (data: AppSavedData) => {
    if (share) throw new Error('Stop sharing first, under Parents. Otherwise the backup would replace the baby on both phones.');
    // No simulation state is updated until the complete file is safely stored.
    const { shelf: books = [], ...journey } = data;
    const merged = books.length ? withBooks(shelf, books) : shelf;
    if (!merged) throw new Error('The shelf is full. Throw a book away before restoring this backup.');
    if (books.length) writeShelf(localStorage, merged);
    setShelf(merged);
    const result = persistRestore(localStorage, journey, Date.now());
    restoredRawRef.current = result.raw;
    restoredUnreadable.current = false;
    setSaveWarning('');
    const restored = result.data;
    setUserProfile(restored.userProfile);
    setBaby(restored.baby);
    setBabyState(restored.babyState);
    setParents(restored.parents);
    setSettings(restored.settings);
    setActionRecords(restored.actionRecords);
    setEvents(restored.events);
    setJournalEntries(restored.journalEntries);
    setMilestones(restored.milestones);
    setDayLogs(restored.dayLogs);
    window.clearTimeout(momentTimer.current);
    setMoment(null);
    setNewPicture(null);
    picturesSeen.current = new Set(collected(keepsakes(restored.baby!, restored.dayLogs, restored.milestones)).map(k => k.id));
    chapterSeen.current = chapterIndex(getDevelopmentalAgeDays(restored.baby!));
    setNewChapter(null);
    setHolding(null);
    setPlaying(null); setOuting(null); setLiving(null); setBirthday(false);
    setActiveActionModal(null);
    setNightAlert(null);
    setCurrentScreen('dashboard');
    setFeedback({ text: 'Backup restored.', tone: 'good' });
  };

  // Reset Simulation
  const handleResetSimulation = (keepBook: boolean) => {
    try {
      if (localStorage.getItem(RESTORE_KEY) !== restoredRawRef.current) {
        setSaveWarning('The saved simulation changed in another tab. Reload before deleting it.');
        return;
      }
      if (keepBook && baby) {
        // The book is safe on the shelf before anything is deleted
        const next = withBooks(shelf, [makeBook(baby, parents, dayLogs, milestones, journalEntries)]);
        if (!next) { setSaveWarning('The shelf is full. Throw a book away on the welcome page, or delete this one without keeping it.'); return; }
        writeShelf(localStorage, next);
        setShelf(next);
      }
      // Clear legacy copies before the active slot: a reset must not revive the earlier journey.
      resetAppStorage();
      localStorage.removeItem(RESTORE_KEY);
      // The other phone carries on with its own
      link.current?.leave();
      clearShare(localStorage);
      setShare(null); wait(false); setNews(null);
    } catch {
      setSaveWarning('The browser did not allow saved data to be deleted.');
      return;
    }
    restoredRawRef.current = null;
    restoredUnreadable.current = false;
    setSaveWarning('');
    window.clearTimeout(momentTimer.current);
    setMoment(null);
    setNewPicture(null);
    setFeedback(null);
    picturesSeen.current = new Set();
    chapterSeen.current = 0;
    setNewChapter(null);
    setHolding(null);
    setUserProfile(null);
    setBaby(null);
    setBabyState(null);
    setParents([]);
    setNewBaby(null);
    setSettings(getDefaultSettings());
    setActionRecords([]);
    setEvents([]);
    setJournalEntries([]);
    setMilestones(INITIAL_MILESTONES);
    setDayLogs([]);
    setCurrentScreen('welcome');
  };

  // A result belongs to the screen it happened on
  const goTo = (screen: AppScreen) => { setFeedback(null); setBookTab('pictures'); setCurrentScreen(screen); };
  const unreadEventsCount = events.filter(e => !e.resolved).length;
  const ageDays = baby ? getDevelopmentalAgeDays(baby) : 0;
  const careDay = baby ? getCareDayNumber(baby, settings) : 0;
  const birthdayKept = Boolean(baby && lifeOf(baby).moments.birthday);
  const journeyComplete = baby ? isJourneyComplete(baby) : false;

  const isMainScreen = isMain(currentScreen);

  // Keep the draft fields mounted until onboarding ends, but only render the
  // active step into the visible/focusable layout. Persistence still starts at Meet.
  const isOnboardingFlow = !baby && ['welcome', 'create_baby', 'carers', 'join'].includes(currentScreen);
  const shownPicture = newPicture && baby ? collected(keepsakes(baby, dayLogs, milestones)).find(k => k.id === newPicture.id) : undefined;
  const myself = parents.find(p => p.id === userProfile?.activeParentId) ?? parents[0];
  const together = TOGETHER_URL && baby && myself ? (
    <Together babyName={baby.name} me={myself} other={parents.find(p => p.id !== myself.id)} secret={share?.secret ?? null} status={linkStatus} here={peers > 0}
      joined={peers > 0 || actionRecords.some(r => r.source === 'user' && r.performedByParentId !== myself.id)}
      onStart={startSharing} onStop={stopSharing} onJoin={() => setCurrentScreen('join')} />
  ) : undefined;
  const introPanel = 'flex min-h-0 flex-1 flex-col';

  return (
    <AppShell workspace={!isOnboardingFlow}>
      {saveWarning && <p role="alert" className="px-4 py-2 text-xs text-amber-100 bg-amber-950">{saveWarning}</p>}
      <div className={`parenthood-layout ${isMainScreen ? 'parenthood-layout--navigation' : ''}`}>
        <div className="parenthood-workspace min-w-0 min-h-0 flex flex-col">
      {/* Top App Bar for Main Simulation Screens */}
      {isMainScreen && (
        <TopAppBar
          title={
            currentScreen === 'dashboard' ? (baby?.name ?? 'Parenthood') :
            currentScreen === 'needs_status' ? `About ${baby?.name ?? 'your baby'}` :
            currentScreen === 'parent_status' ? 'Parents' :
            currentScreen === 'event_history' ? 'Timeline' :
            currentScreen === 'journal' ? 'The book' : 'Settings'
          }
          ageDays={ageDays}
          careDay={careDay}
          settings={settings}
          onOpenSettings={() => goTo('settings')}
          onHome={currentScreen === 'dashboard'}
          onUpdateSettings={updateSettings}
        />
      )}

      {/* Screen Router */}
      <main ref={mainRef} className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {currentScreen === 'welcome' && (
          <div className="flex-1 flex flex-col overflow-y-auto">
            <WelcomeScreen onStart={() => setCurrentScreen('create_baby')} onJoin={TOGETHER_URL ? () => setCurrentScreen('join') : undefined}>
              <BookShelf books={shelf} onRemove={id => {
                const next = shelf.filter(b => b.id !== id);
                try { writeShelf(localStorage, next); setShelf(next); } catch { setSaveWarning('The browser did not allow the book to be removed.'); }
              }} />
            </WelcomeScreen>
            <div className="px-4 pb-4">
              <BackupControls onRestore={handleRestoreBackup} />
            </div>
          </div>
        )}

        {currentScreen === 'join' && (
          <JoinScreen code={invite} already={baby?.name} onBackup={handleExportBackup} onJoin={joinBaby}
            onBack={() => { setInvite(''); setCurrentScreen(baby ? 'dashboard' : 'welcome'); }} />
        )}

        {isOnboardingFlow && (
          <>
            <div className={currentScreen === 'create_baby' ? introPanel : 'hidden'}>
              <CreateBabyScreen books={shelf} unitSystem={settings.unitSystem} onUnitsChange={unitSystem => updateSettings({ unitSystem })} onComplete={handleBabyChosen} onBack={() => setCurrentScreen('welcome')} />
            </div>
            <div className={currentScreen === 'carers' ? introPanel : 'hidden'}>
              <CarersScreen babyName={newBaby?.name ?? ''} onNext={handleArrival} onBack={() => setCurrentScreen('create_baby')} />
            </div>
          </>
        )}

        {currentScreen === 'dashboard' && baby && babyState && userProfile && (
          <DashboardScreen
            baby={baby}
            babyState={babyState}
            parents={parents}
            userProfile={userProfile}
            settings={settings}
            recentEvents={events}
            dayLogs={dayLogs}
            milestones={milestones}
            covered={covered}
            partner={other && linkStatus !== 'unreadable' ? { name: other.name, here: peers > 0, doing: theirTurn, away: elsewhere(theirDoing) } : null}
            news={news}
            lastCareAt={actionRecords.reduce((t, a) => (a.source === 'autopilot' ? t : Math.max(t, a.timestamp)), 0)}
            moment={moment}
            result={feedback}
            life={nextMoment(baby, parents, settings.simulatedTimeMs, babyState.isSleeping)}
            onLife={() => { setFeedback(null); setLiving(nextMoment(baby, parents, settings.simulatedTimeMs, babyState.isSleeping)); }}
            guide={guide}
            onFirst={takeFirst}
            onHello={() => { if (guide && !lifeOf(baby).moments[firstKey('hello')]) rememberFirst('hello'); }}
            onRemind={at => download(reminderFile(baby.name, Date.now() + (at - settings.simulatedTimeMs) / Math.max(1, settings.timeSpeed), Date.now(), location.origin + location.pathname), 'text/calendar', 'look-in.ics')}
            onCare={requestCare}
            onSwitchActiveParent={handleSwitchActiveParent}
            onResolveEvent={handleResolveEvent}
            onNavigate={goTo}
          />
        )}

        {currentScreen === 'needs_status' && baby && babyState && (
          <NeedsStatusScreen
            baby={baby}
            babyState={babyState}
            scoreReport={scoreReport}
            simulatedTimeMs={settings.simulatedTimeMs}
            unitSystem={settings.unitSystem}
            dayLogs={dayLogs}
            onOpenAction={requestCare}
          />
        )}

        {currentScreen === 'parent_status' && userProfile && (
          <ParentStatusScreen
            parents={parents}
            userProfile={userProfile}
            scoreReport={scoreReport}
            baby={baby || undefined}
            babyState={babyState || undefined}
            onSwitchActiveParent={handleSwitchActiveParent}
            shared={share !== null}
            together={together}
            onOpenSelfCare={() => requestCare('parent_break')}
            actionRecords={actionRecords}
            events={events}
            dayLogs={dayLogs}
          />
        )}

        {currentScreen === 'event_history' && (
          <EventHistoryScreen
            events={events}
            actions={actionRecords}
            onResolveEvent={handleResolveEvent}
          />
        )}

        {currentScreen === 'journal' && baby && (
          <JournalScreen
            openAt={bookTab}
            shared={share !== null}
            baby={baby}
            milestones={milestones}
            journalEntries={journalEntries}
            recentEvents={events}
            dayLogs={dayLogs}
            simulatedTimeMs={settings.simulatedTimeMs}
            onAddJournalEntry={(entry) => setJournalEntries(prev => [entry, ...prev])}
            onPictureNote={handlePictureNote}
          />
        )}

        {currentScreen === 'journey_report' && baby && babyState && (
          <JourneyReportScreen
            baby={baby}
            babyState={babyState}
            parents={parents}
            userProfile={userProfile}
            actionRecords={actionRecords}
            events={events}
            dayLogs={dayLogs}
            milestones={milestones}
            journalEntries={journalEntries}
            onKeepGoing={() => setCurrentScreen('dashboard')}
            onStartAgain={() => handleResetSimulation(true)}
          />
        )}

        {currentScreen === 'settings' && (
          <SettingsScreen
            settings={settings}
            onUpdateSettings={updateSettings}
            babyName={baby?.name}
            roomChoices={baby && <RoomChoices baby={baby} onChange={room => setBaby(prev => prev && { ...prev, room })} />}
            onResetSimulation={handleResetSimulation}
            shared={share !== null}
            together={together}
            tellUs={<TellUs about={`Parenthood ${__APP_VERSION__}${baby ? `, a baby ${formatDevelopmentalAge(getDevelopmentalAgeDays(baby))}, ${new Date(settings.simulatedTimeMs).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : ''}.`} />}
            backupControls={<BackupControls onRestore={handleRestoreBackup} onExport={handleExportBackup} />}
          />
        )}
      </main>

      {isMainScreen && journeyComplete && (
        <button
          onClick={() => (birthdayKept ? setCurrentScreen('journey_report') : setBirthday(true))}
          className="px-4 py-3 text-base font-semibold text-ink bg-lamp hover:bg-lamp-deep text-center w-full"
        >
          {birthdayKept ? `${baby?.name} is one. See how it all went.` : `It's ${baby?.name}'s birthday.`}
        </button>
      )}
      {isMainScreen && currentScreen !== 'dashboard' && <Disclaimer />}
        </div>

      {/* Bottom Navigation Bar for Main Simulation Screens */}
      {isMainScreen && (
        <BottomNavigationBar
          currentScreen={currentScreen}
          onNavigate={goTo}
          unreadEventsCount={unreadEventsCount}
          settings={settings}
          onUpdateSettings={updateSettings}
        />
      )}

      </div>

      {/* Interactive Action Modal */}
      {baby && babyState && userProfile && (
        <CareSheet
          actionType={activeActionModal}
          baby={baby}
          babyState={babyState}
          unitSystem={settings.unitSystem}
          hour={new Date(settings.simulatedTimeMs).getHours()}
          onClose={() => setActiveActionModal(null)}
          onStart={startCare}
        />
      )}

      {slow && settling && baby && currentScreen !== 'join' && (
        <div role="status" className="fixed inset-0 z-50 grid place-items-center bg-stone-950/90 p-6">
          <p className="font-story text-2xl font-semibold text-center">Finding out how {baby.name} is...</p>
        </div>
      )}
      {arriving && baby && <Arrival baby={baby} parent={parents[0]?.name ?? ''} units={settings.unitSystem} onDone={() => setArriving(false)} />}
      {holding && baby && babyState && (
        <HoldScene
          baby={baby} babyState={babyState} simTime={settings.simulatedTimeMs} result={holding.result}
          carer={Math.max(0, parents.findIndex(p => p.id === userProfile?.activeParentId))}
          onSettled={holdCounts} onPutDown={() => endHold(false)} onCot={() => endHold(true)}
        />
      )}
      {playing && baby && babyState && (
        <PlayScene baby={baby} babyState={babyState} game={playing} carer={Math.max(0, parents.findIndex(p => p.id === userProfile?.activeParentId))}
          onDone={r => { setPlaying(null); if (r.rounds > 0) performRef.current('play', r); }} />
      )}
      {outing && baby && babyState && (
        <OutingScene baby={baby} babyState={babyState} place={outing} hour={new Date(settings.simulatedTimeMs).getHours()} weather={weatherAt(settings.simulatedTimeMs)} season={seasonAt(settings.simulatedTimeMs)}
          onDone={seen => { setOuting(null); if (seen) performRef.current('outing', { seen }); }} />
      )}
      {living && baby && <LifeMomentCard moment={living} baby={baby} parents={parents} activeId={userProfile?.activeParentId ?? ''} onChoose={c => chooseInLife(living, c)} onClose={() => setLiving(null)} />}
      {birthday && baby && <Birthday baby={baby} letter={buildLetter(baby, parents, dayLogs, milestones, journalEntries)} from={signature(parents)} onDone={endBirthday} />}
      {newChapter !== null && baby && <ChapterCard baby={baby} index={newChapter} onClose={() => setNewChapter(null)} />}

      {newPicture && baby && shownPicture && (
        <KeepsakeDialog
          key={newPicture.id}
          baby={baby}
          keepsake={shownPicture}
          note={pictureNote(journalEntries, shownPicture.id)}
          onNote={text => handlePictureNote(shownPicture, text)}
          heading="A new picture for the wall"
          others={newPicture.others}
          onClose={() => setNewPicture(null)}
        />
      )}

      {/* Night alert overlay (M7) */}
      {nightAlert && !theirTurn && !activeActionModal && !moment && !newPicture && !holding && !arriving && !playing && !outing && !living && !birthday && newChapter === null && baby && babyState && !babyState.isSleeping && (
        <NightAlert
          babyName={baby.name}
          atMs={nightAlert.atMs}
          mood={babyState.mood}
          cryIntensity={ensurePersonality(baby).cryIntensity}
          soundEnabled={settings.soundEffectsEnabled}
          onGoToBaby={() => { setNightAlert(null); setCurrentScreen('dashboard'); }}
        />
      )}

      {/* Screen-reader announcement of each action's result (the visual toast below disappears after a few seconds) */}
      <div role="status" aria-live="polite" className="sr-only">{feedback?.text ?? ''}</div>

      {/* Action feedback toast */}
      {feedback && currentScreen !== 'dashboard' && (
        <div
          aria-hidden="true"
          onClick={() => setFeedback(null)}
          className={`absolute left-4 right-4 bottom-28 lg:bottom-12 lg:left-auto lg:max-w-sm z-40 px-4 py-3 rounded-xl text-base cursor-pointer ${feedback.tone === 'bad' ? 'bg-rose-900 text-rose-50' : 'bg-lamp text-ink'}`}
        >
          {feedback.text}
        </div>
      )}
    </AppShell>
  );
}
