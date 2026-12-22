/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { 
  Home, 
  Baby, 
  Users, 
  History, 
  BookOpen, 
  Settings, 
  Play, 
  Pause, 
  Volume2,
  VolumeX,
  Armchair,
} from 'lucide-react';
import { AppScreen, SimulationSettings } from '../types';
import { formatDevelopmentalAge } from '../simulation/clock';

interface NavigationProps {
  currentScreen: AppScreen;
  onNavigate: (screen: AppScreen) => void;
  unreadEventsCount: number;
  settings: SimulationSettings;
  onUpdateSettings: (newSettings: Partial<SimulationSettings>) => void;
  babyName?: string;
  ageDays?: number;
}

export const TopAppBar: React.FC<{
  title: string;
  ageDays?: number;
  careDay?: number;
  onHome?: boolean;
  settings: SimulationSettings;
  onOpenSettings: () => void;
  onUpdateSettings: (newSettings: Partial<SimulationSettings>) => void;
}> = ({ title, ageDays, careDay, onHome, settings, onOpenSettings, onUpdateSettings }) => {
  const speeds = [
    { label: '1x', value: 1 },
    { label: '60x', value: 60 },
    { label: '300x', value: 300 }
  ];
  const time = new Date(settings.simulatedTimeMs).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  return (
    <header className="z-20 bg-stone-900 px-4 md:px-6 py-2.5 shrink-0 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <div className="min-w-0 flex-1 basis-40">
        <h1 className="text-2xl font-bold leading-tight text-stone-50 truncate">{title}</h1>
        {onHome && (
          <p className="text-sm text-stone-300">
            Day {(careDay ?? 0) + 1} together, {time}. {formatDevelopmentalAge(ageDays ?? 0).replace(/^./, c => c.toUpperCase())}.
          </p>
        )}
      </div>

      {/* Testing controls, only when switched on in Settings */}
      {settings.developerMode && (
        <div className="order-last sm:order-none flex items-center gap-1 bg-stone-950 p-1 rounded-full">
          <button
            onClick={() => onUpdateSettings({ isPaused: !settings.isPaused })}
            className={`grid place-items-center w-9 h-9 rounded-full ${settings.isPaused ? 'bg-lamp text-ink' : 'text-stone-300 hover:bg-stone-800'}`}
            aria-label={settings.isPaused ? 'Resume simulation' : 'Pause simulation'}
            aria-pressed={settings.isPaused}
          >
            {settings.isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
          </button>
          {speeds.map((s) => {
            const on = settings.timeSpeed === s.value && !settings.isPaused;
            return (
              <button key={s.value} aria-pressed={on} onClick={() => onUpdateSettings({ timeSpeed: s.value, isPaused: false })} className={`h-9 px-2.5 text-sm rounded-full ${on ? 'bg-teal-700 text-white font-bold' : 'text-stone-300 hover:bg-stone-800'}`}>
                {s.label}
              </button>
            );
          })}
        </div>
      )}
      <a href="./quiet.html" aria-label="Just sit for a while" title="Just sit for a while" className="max-[359px]:hidden shrink-0 grid place-items-center w-11 h-11 -mr-1 rounded-full text-stone-300 hover:bg-stone-800"><Armchair className="w-6 h-6" /></a>
      <button type="button" onClick={() => onUpdateSettings({ soundEffectsEnabled: !settings.soundEffectsEnabled })} aria-pressed={settings.soundEffectsEnabled} aria-label="Sound" className="shrink-0 grid place-items-center w-11 h-11 -mr-1 rounded-full text-stone-300 hover:bg-stone-800">
        {settings.soundEffectsEnabled ? <Volume2 className="w-6 h-6" /> : <VolumeX className="w-6 h-6" />}
      </button>
      <button type="button" onClick={onOpenSettings} aria-label="Settings" className="lg:hidden shrink-0 grid place-items-center w-11 h-11 -mr-2 rounded-full text-stone-300 hover:bg-stone-800">
        <Settings className="w-6 h-6" />
      </button>
    </header>
  );
};

export const BottomNavigationBar: React.FC<NavigationProps> = ({ currentScreen, onNavigate, unreadEventsCount }) => {
  const items: { screen: AppScreen; label: string; icon: React.FC<{ className?: string }>; wideOnly?: boolean }[] = [
    { screen: 'dashboard', label: 'Room', icon: Home },
    { screen: 'needs_status', label: 'About', icon: Baby },
    { screen: 'journal', label: 'Book', icon: BookOpen },
    { screen: 'parent_status', label: 'Parents', icon: Users },
    { screen: 'event_history', label: 'Timeline', icon: History },
    { screen: 'settings', label: 'Settings', icon: Settings, wideOnly: true },
  ];

  return (
    <nav aria-label="Parenthood screens" className="parenthood-nav z-20 shrink-0 bg-stone-950 px-2 pt-1.5 pb-2 lg:px-3 lg:py-5">
      <p aria-hidden="true" className="hidden lg:block px-3 pb-5 font-story text-2xl font-bold text-stone-50">Parenthood</p>
      <div className="grid grid-cols-5 max-w-lg md:max-w-2xl mx-auto lg:grid-cols-1 lg:gap-1">
        {items.map(({ screen, label, icon: Icon, wideOnly }) => {
          const on = currentScreen === screen;
          return (
            <button
              key={screen}
              aria-current={on ? 'page' : undefined}
              onClick={() => onNavigate(screen)}
              className={`${wideOnly ? 'hidden lg:flex' : 'flex'} relative flex-col items-center justify-center gap-0.5 min-h-12 min-w-0 rounded-xl text-[13px] lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-base ${on ? 'text-lamp font-bold lg:bg-stone-800' : 'text-stone-300 hover:text-stone-50'}`}
            >
              <Icon className="w-6 h-6" />
              <span>{label}</span>
              {screen === 'event_history' && unreadEventsCount > 0 && (
                <span className="absolute top-0.5 left-[calc(50%+.4rem)] lg:static lg:ml-auto min-w-5 h-5 px-1 rounded-full bg-rose-700 text-white text-xs font-bold grid place-items-center">
                  {unreadEventsCount > 9 ? '9+' : unreadEventsCount}<span className="sr-only"> new</span>
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
