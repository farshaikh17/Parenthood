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
  DifficultyMode, 
  UnitSystem,
  HouseholdType, 
  JournalEntry, 
  Milestone, 
  Parent, 
  ScoreReport, 
  SimulationEvent, 
  SimulationSettings, 
  UserMotivation, 
  UserProfile 
} from './types';
import { recordTickEvents, SimulationEngine } from './simulation/engine';
import { runAwayCatchup } from './simulation/autopilot';
import { getCareDayNumber, getDevelopmentalAgeDays, isJourneyComplete } from './simulation/clock';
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
import { ActionModal } from './components/ActionModal';

import { WelcomeScreen } from './screens/WelcomeScreen';
import { OnboardingScreen } from './screens/OnboardingScreen';
import { ParentProfileScreen } from './screens/ParentProfileScreen';
import { DifficultyScreen } from './screens/DifficultyScreen';
import { CreateBabyScreen } from './screens/CreateBabyScreen';
import { DashboardScreen } from './screens/DashboardScreen';
import { NeedsStatusScreen } from './screens/NeedsStatusScreen';
import { ParentStatusScreen } from './screens/ParentStatusScreen';
import { EventHistoryScreen } from './screens/EventHistoryScreen';
import { JournalScreen } from './screens/JournalScreen';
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
  if (!loaded.baby || !loaded.babyState) return { ...loaded, restoredRaw, restoreWarning };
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
  };
}

/** How often background tick changes are written when the player does nothing. */
const TICK_SAVE_INTERVAL_MS = 15_000;

const SCREEN_TITLES: Partial<Record<AppScreen, string>> = {
  onboarding: 'Getting started',
  parent_profile: 'Caregivers',
  difficulty_select: 'Choose your journey',
  create_baby: 'Meet your baby',
  needs_status: 'Baby needs',
  parent_status: 'Caregivers',
  event_history: 'Timeline',
  journal: 'Journal',
  settings: 'Settings',
  journey_report: 'Journey report',
};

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

  // Active Screen state
  const [currentScreen, setCurrentScreen] = useState<AppScreen>(
    initialData.baby ? 'dashboard' : 'welcome'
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

  const snapshot: AppSavedData = {
    userProfile, baby, babyState, parents, settings, actionRecords, events, journalEntries, milestones, dayLogs,
  };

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
      milestones.filter(m => m.unlocked).length, JSON.stringify(playerSettings), baby.name,
    ];
    const playerChange = saveKey.some((v, i) => v !== lastSaveKeyRef.current[i]);
    lastSaveKeyRef.current = saveKey;
    if (playerChange || Date.now() - lastSaveAtRef.current >= TICK_SAVE_INTERVAL_MS) writeSave();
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
    if (!baby || !babyState || settings.isPaused) return;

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
      if (elapsedMs >= 3000) {
        const result = runAwayCatchup(
          { baby, babyState, parents, userProfile, settings, events, actionRecords, milestones, dayLogs },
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
  }, [baby, babyState, parents, settings, events, actionRecords, milestones, dayLogs, userProfile]);

  // At the end of every care day, write a factual journal entry automatically (no AI, no invention)
  useEffect(() => {
    if (!baby) return;
    const today = getCareDayNumber(baby, settings);
    const missing = dayLogs.filter(d => d.dayNumber < today && !journalEntries.some(j => j.dayNumber === d.dayNumber));
    if (missing.length === 0) return;
    const entries = missing.map(d => autoJournalEntry(baby, d.dayNumber, d, baby.birthTimestamp + (d.dayNumber + 1) * 86400000, milestones, events));
    setJournalEntries(prev => [...entries.reverse(), ...prev]);
  }, [baby, settings.simulatedTimeMs, dayLogs, journalEntries, milestones, events]);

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
  }, [baby, babyState, parents, userProfile, settings, events, actionRecords, milestones, dayLogs]);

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
  const handleOnboardingStep1 = (data: { motivation: UserMotivation; householdType: HouseholdType }) => {
    setUserProfile({
      id: `user_${Date.now()}`,
      motivation: data.motivation,
      householdType: data.householdType,
      primaryParentName: 'Alex',
      partnerName: data.householdType === 'two_parent' ? 'Jordan' : undefined,
      onboardingCompleted: false,
      activeParentId: 'parent_primary',
      createdAt: Date.now(),
    });
    setCurrentScreen('parent_profile');
  };

  const handleOnboardingStep2 = (data: { primaryParentName: string; partnerName?: string; parents: Parent[] }) => {
    setUserProfile(prev => prev ? {
      ...prev,
      primaryParentName: data.primaryParentName,
      partnerName: data.partnerName,
    } : null);
    setParents(data.parents);
    setCurrentScreen('difficulty_select');
  };

  const handleOnboardingStep3 = (difficulty: DifficultyMode, nighttimeAlerts: boolean, unitSystem: UnitSystem) => {
    setSettings(prev => ({
      ...prev,
      difficulty,
      nighttimeAlertsEnabled: nighttimeAlerts,
      unitSystem,
    }));
    setCurrentScreen('create_baby');
  };

  const handleBabyCreation = (newBaby: Baby) => {
    // Ask the browser to keep this site's storage (helps on iOS Safari, which can clear unused sites' data).
    // Requested here, on a user action, because some browsers show a prompt. Failure changes nothing.
    navigator.storage?.persist?.().catch(() => {});
    const initialBabyState: BabyState = {
      hunger: 35,
      sleepiness: 25,
      diaperSoiled: 10,
      diaperType: 'clean',
      gasDiscomfort: 15,
      comfort: 88,
      energy: 85,
      isSleeping: false,
      sleepMinutesElapsed: 0,
      awakeMinutesElapsed: 20,
      healthState: 'healthy',
      mood: 'quiet_alert',
      lastFedTimestamp: Date.now() - (45 * 60 * 1000),
      lastDiaperTimestamp: Date.now() - (30 * 60 * 1000),
      lastBurpedTimestamp: Date.now() - (45 * 60 * 1000),
      lastSootherTimestamp: Date.now(),
      lastTummyTimeTimestamp: Date.now() - (120 * 60 * 1000),
      cryingMinutesContinuous: 0,
    };

    setBaby(newBaby);
    setBabyState(initialBabyState);
    setUserProfile(prev => prev ? { ...prev, onboardingCompleted: true } : null);
    setSettings(prev => ({ ...prev, simulatedTimeMs: Date.now(), lastRealTimestampMs: Date.now(), isPaused: false }));
    setCurrentScreen('dashboard');
    soundFx.playSuccessChime();
  };

  // Care Action Handler
  const handlePerformAction = (actionType: string, params?: any) => {
    if (!baby || !babyState) return;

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
    if (result.record.effectiveness !== 'ineffective') soundFx.playSuccessChime();
  };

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
    const content = encodeBackup(snapshot);
    const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `parenthood-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  const handleRestoreBackup = (data: AppSavedData) => {
    // No simulation state is updated until the complete file is safely stored.
    const result = persistRestore(localStorage, data, Date.now());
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
    setActiveActionModal(null);
    setNightAlert(null);
    setCurrentScreen('dashboard');
    setFeedback({ text: 'Backup restored.', tone: 'good' });
  };

  // Reset Simulation
  const handleResetSimulation = () => {
    try {
      if (localStorage.getItem(RESTORE_KEY) !== restoredRawRef.current) {
        setSaveWarning('The saved simulation changed in another tab. Reload before deleting it.');
        return;
      }
      // Clear legacy copies before the active slot: a reset must not revive the earlier journey.
      resetAppStorage();
      localStorage.removeItem(RESTORE_KEY);
    } catch {
      setSaveWarning('The browser did not allow saved data to be deleted.');
      return;
    }
    restoredRawRef.current = null;
    restoredUnreadable.current = false;
    setSaveWarning('');
    setUserProfile(null);
    setBaby(null);
    setBabyState(null);
    setParents([]);
    setSettings(getDefaultSettings());
    setActionRecords([]);
    setEvents([]);
    setJournalEntries([]);
    setMilestones(INITIAL_MILESTONES);
    setDayLogs([]);
    setCurrentScreen('welcome');
  };

  const unreadEventsCount = events.filter(e => !e.resolved).length;
  const ageDays = baby ? getDevelopmentalAgeDays(baby) : 0;
  const careDay = baby ? getCareDayNumber(baby, settings) : 0;
  const journeyComplete = baby ? isJourneyComplete(baby) : false;

  const isMainScreen = ['dashboard', 'needs_status', 'parent_status', 'event_history', 'journal', 'settings'].includes(currentScreen);

  // Keep the draft fields mounted until onboarding ends, but only render the
  // active step into the visible/focusable layout. Persistence still starts at Meet.
  const isOnboardingFlow = !baby && ['welcome', 'onboarding', 'parent_profile', 'difficulty_select', 'create_baby'].includes(currentScreen);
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
            currentScreen === 'dashboard' ? 'Parenthood' :
            currentScreen === 'needs_status' ? 'Baby Needs' :
            currentScreen === 'parent_status' ? 'Caregivers' :
            currentScreen === 'event_history' ? 'Timeline' :
            currentScreen === 'journal' ? 'Baby Journal' : 'Settings'
          }
          babyName={baby?.name}
          ageDays={ageDays}
          careDay={careDay}
          settings={settings}
          onUpdateSettings={updateSettings}
        />
      )}

      {/* Screen Router */}
      <main ref={mainRef} className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {currentScreen === 'welcome' && (
          <div className="flex-1 flex flex-col overflow-y-auto">
            <WelcomeScreen onStart={() => setCurrentScreen('onboarding')} />
            <div className="px-4 pb-4">
              <BackupControls onRestore={handleRestoreBackup} />
            </div>
          </div>
        )}

        {isOnboardingFlow && (
          <>
            <div className={currentScreen === 'onboarding' ? introPanel : 'hidden'}>
              <OnboardingScreen
                onNext={handleOnboardingStep1}
                onBack={() => setCurrentScreen('welcome')}
              />
            </div>
            <div className={currentScreen === 'parent_profile' ? introPanel : 'hidden'}>
              <ParentProfileScreen
                householdType={userProfile?.householdType ?? 'two_parent'}
                onNext={handleOnboardingStep2}
                onBack={() => setCurrentScreen('onboarding')}
              />
            </div>
            <div className={currentScreen === 'difficulty_select' ? introPanel : 'hidden'}>
              <DifficultyScreen
                onNext={handleOnboardingStep3}
                onBack={() => setCurrentScreen('parent_profile')}
              />
            </div>
            <div className={currentScreen === 'create_baby' ? introPanel : 'hidden'}>
              <CreateBabyScreen
                unitSystem={settings.unitSystem}
                onComplete={handleBabyCreation}
                onBack={() => setCurrentScreen('difficulty_select')}
              />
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
            scoreReport={scoreReport}
            recentEvents={events}
            onOpenActionModal={(action) => setActiveActionModal(action)}
            onSwitchActiveParent={handleSwitchActiveParent}
            onResolveEvent={handleResolveEvent}
            onNavigate={(screen) => setCurrentScreen(screen)}
          />
        )}

        {currentScreen === 'needs_status' && baby && babyState && (
          <NeedsStatusScreen
            baby={baby}
            babyState={babyState}
            scoreReport={scoreReport}
            simulatedTimeMs={settings.simulatedTimeMs}
            unitSystem={settings.unitSystem}
            onOpenAction={(action) => setActiveActionModal(action)}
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
            onOpenSelfCare={() => setActiveActionModal('parent_break')}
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
            baby={baby}
            milestones={milestones}
            journalEntries={journalEntries}
            recentEvents={events}
            dayLogs={dayLogs}
            simulatedTimeMs={settings.simulatedTimeMs}
            onAddJournalEntry={(entry) => setJournalEntries(prev => [entry, ...prev])}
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
            onKeepGoing={() => setCurrentScreen('dashboard')}
            onStartAgain={handleResetSimulation}
          />
        )}

        {currentScreen === 'settings' && (
          <SettingsScreen
            settings={settings}
            onUpdateSettings={updateSettings}
            onResetSimulation={handleResetSimulation}
            backupControls={<BackupControls onRestore={handleRestoreBackup} onExport={handleExportBackup} />}
          />
        )}
      </main>

      {isMainScreen && journeyComplete && (
        <button
          onClick={() => setCurrentScreen('journey_report')}
          className="px-4 py-2 text-[11px] text-teal-100 bg-teal-950/80 border-t border-teal-800 text-center w-full hover:bg-teal-900/80"
        >
          {baby?.name} has reached six months 🎉 — tap to see your journey report. You can keep caring afterwards.
        </button>
      )}
      {isMainScreen && <Disclaimer />}
        </div>

      {/* Bottom Navigation Bar for Main Simulation Screens */}
      {isMainScreen && (
        <BottomNavigationBar
          currentScreen={currentScreen}
          onNavigate={(screen) => setCurrentScreen(screen)}
          unreadEventsCount={unreadEventsCount}
          settings={settings}
          onUpdateSettings={updateSettings}
        />
      )}

      </div>

      {/* Interactive Action Modal */}
      {baby && babyState && userProfile && (
        <ActionModal
          isOpen={activeActionModal !== null}
          actionType={activeActionModal}
          baby={baby}
          babyState={babyState}
          parents={parents}
          userProfile={userProfile}
          unitSystem={settings.unitSystem}
          onClose={() => setActiveActionModal(null)}
          onConfirmAction={handlePerformAction}
        />
      )}

      {/* Night alert overlay (M7) */}
      {nightAlert && !activeActionModal && baby && babyState && !babyState.isSleeping && (
        <NightAlert
          babyName={baby.name}
          atMs={nightAlert.atMs}
          cryIntensity={ensurePersonality(baby).cryIntensity}
          soundEnabled={settings.soundEffectsEnabled}
          onGoToBaby={() => { setNightAlert(null); setCurrentScreen('dashboard'); }}
        />
      )}

      {/* Screen-reader announcement of each action's result (the visual toast below disappears after a few seconds) */}
      <div role="status" aria-live="polite" className="sr-only">{feedback?.text ?? ''}</div>

      {/* Action feedback toast */}
      {feedback && (
        <div
          aria-hidden="true"
          onClick={() => setFeedback(null)}
          className={`absolute left-3 right-3 bottom-24 lg:bottom-12 lg:left-auto lg:max-w-sm z-40 p-3 rounded-2xl border text-xs leading-relaxed shadow-xl cursor-pointer animate-in fade-in slide-in-from-bottom-2 duration-200 ${
            feedback.tone === 'good' ? 'bg-teal-950/95 border-teal-700 text-teal-100'
            : feedback.tone === 'bad' ? 'bg-rose-950/95 border-rose-800 text-rose-100'
            : 'bg-stone-800/95 border-stone-600 text-stone-100'
          }`}
        >
          {feedback.text}
        </div>
      )}
    </AppShell>
  );
}
