/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { SimulationSettings, UnitSystem } from '../types';
import { DISCLAIMER_LONG, TIME_MODEL_EXPLAINER } from '../content/copy';
import { estimateRealDays } from '../simulation/clock';
import { 
  Settings as SettingsIcon, 
  ShieldAlert, 
  Flame, 
  Bell, 
  Volume2, 
  VolumeX, 
  RotateCcw, 
  Clock, 
  Ruler,
  Zap,
} from 'lucide-react';
import { canPromptInstall, isIOSDevice, isInstalled, onInstallAvailabilityChange, promptInstall } from '../pwa/install';
import { Download } from 'lucide-react';

interface SettingsScreenProps {
  settings: SimulationSettings;
  onUpdateSettings: (newSettings: Partial<SimulationSettings>) => void;
  onResetSimulation: () => void;
  backupControls?: React.ReactNode;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings,
  onUpdateSettings,
  onResetSimulation,
  backupControls,
}) => {
  const [installTick, setInstallTick] = useState(0);
  useEffect(() => onInstallAvailabilityChange(() => setInstallTick(t => t + 1)), []);
  void installTick;
  return (
    <div className="w-full max-w-4xl mx-auto min-h-0 flex-1 p-4 md:p-6 space-y-4 text-stone-100 overflow-y-auto animate-in fade-in duration-200">
      
      {/* Top Banner */}
      <div className="p-4 rounded-3xl bg-gradient-to-r from-stone-800/80 to-stone-900/90 border border-stone-700/60 shadow-lg flex items-center justify-between">
        <div>
          <span className="text-[10px] uppercase font-bold text-teal-400 font-mono">Settings</span>
          <h2 className="text-base font-bold text-stone-100 mt-0.5">Settings</h2>
          <p className="text-xs text-stone-400">
            Version <span className="text-teal-300 font-medium">{__APP_VERSION__}</span>
          </p>
        </div>

        <div className="p-2.5 rounded-2xl bg-stone-950/60 border border-stone-800 text-teal-400">
          <SettingsIcon className="w-5 h-5" />
        </div>
      </div>

      {/* Units */}
      <div className="p-4 rounded-2xl bg-stone-800/40 border border-stone-700/60 space-y-3">
        <div className="flex items-center space-x-2 text-xs font-bold text-stone-200">
          <Ruler className="w-4 h-4 text-teal-400" />
          <span>Measurement units</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {([
            { v: 'imperial', label: 'Imperial', desc: 'lb / oz, in, fl oz' },
            { v: 'metric', label: 'Metric', desc: 'kg / g, cm, ml' }
          ] as { v: UnitSystem; label: string; desc: string }[]).map(u => (
            <button
              key={u.v}
              onClick={() => onUpdateSettings({ unitSystem: u.v })}
              className={`p-3 rounded-xl border text-left transition-all ${
                settings.unitSystem === u.v ? 'bg-teal-950 border-teal-500 text-teal-100 font-semibold' : 'bg-stone-900 border-stone-700 text-stone-400'
              }`}
            >
              <div className="text-xs font-bold">{u.label}</div>
              <div className="text-[10px] text-stone-400 mt-1">{u.desc}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Time model */}
      <div className="p-4 rounded-2xl bg-stone-800/40 border border-stone-700/60 space-y-2">
        <div className="flex items-center space-x-2 text-xs font-bold text-stone-200">
          <Clock className="w-4 h-4 text-teal-400" />
          <span>How time works</span>
        </div>
        <p className="text-[11px] text-stone-400 leading-relaxed">{TIME_MODEL_EXPLAINER}</p>
        <p className="text-[10px] text-stone-400">
          Current schedule: about {estimateRealDays(settings.compressionSchedule)} real days for six months.
          {settings.compressionSchedule.map(s => ` ≤${s.untilAgeDays}d: ${s.devDaysPerRealDay}×`).join(' ·')}
        </p>
      </div>

      {/* Away policy */}
      <div className="p-4 rounded-2xl bg-stone-800/40 border border-stone-700/60 space-y-2">
        <div className="flex items-start justify-between">
          <div className="flex items-center space-x-2 text-xs font-bold text-stone-200">
            <Clock className="w-4 h-4 text-teal-400" />
            <label htmlFor="away-care-toggle">Simulated care while the app is closed</label>
          </div>
          <input
            type="checkbox"
            id="away-care-toggle"
            checked={settings.awayAutopilotEnabled}
            onChange={(e) => onUpdateSettings({ awayAutopilotEnabled: e.target.checked })}
            className="accent-teal-500 w-5 h-5 rounded cursor-pointer"
          />
        </div>
        <p className="text-[11px] text-stone-400 leading-relaxed">
          The baby keeps living while you're away. With this on, basic care (feeds, changes, burps, settling) is covered by a simulated caregiver — slowly, and never the last stretch before you return. Everything it does is logged in the Timeline. Turn it off and nobody looks after the baby while you're gone.
        </p>
      </div>

      {/* Testing controls (developer mode only) */}
      {settings.developerMode && (
      <div className="p-4 rounded-2xl bg-stone-800/40 border border-stone-700/60 space-y-3">
        <div className="flex items-center space-x-2 text-xs font-bold text-stone-200">
          <Clock className="w-4 h-4 text-teal-400" />
          <span>Testing: simulation speed</span>
        </div>
        <p className="text-[11px] text-stone-400 leading-relaxed">
          For testing only. Speeds up the care clock, so your journal and reports will show compressed days.
        </p>

        <div className="grid grid-cols-3 gap-2 pt-1">
          {[
            { label: '1x (Real Time)', value: 1, desc: '1s = 1s' },
            { label: '60x (Fast)', value: 60, desc: '1m = 1h' },
            { label: '300x (Rapid)', value: 300, desc: '1m = 5h' },
          ].map((item) => (
            <button
              key={item.value}
              onClick={() => onUpdateSettings({ timeSpeed: item.value, isPaused: false })}
              className={`p-2.5 rounded-xl border text-center transition-all ${
                settings.timeSpeed === item.value && !settings.isPaused
                  ? 'bg-teal-950 border-teal-500 text-teal-200 font-bold'
                  : 'bg-stone-900 border-stone-700 text-stone-400 hover:bg-stone-850'
              }`}
            >
              <div className="text-xs">{item.label}</div>
              <div className="text-[9px] text-stone-400 font-mono mt-0.5">{item.desc}</div>
            </button>
          ))}
        </div>
      </div>
      )}

      {/* Section 2: Difficulty Selection */}
      <div className="p-4 rounded-2xl bg-stone-800/40 border border-stone-700/60 space-y-3">
        <div className="flex items-center space-x-2 text-xs font-bold text-stone-200">
          <ShieldAlert className="w-4 h-4 text-amber-400" />
          <span>Difficulty Mode</span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => onUpdateSettings({ difficulty: 'realistic' })}
            className={`p-3 rounded-xl border text-left transition-all ${
              settings.difficulty === 'realistic'
                ? 'bg-teal-950 border-teal-500 text-teal-100 font-semibold'
                : 'bg-stone-900 border-stone-700 text-stone-400'
            }`}
          >
            <div className="text-xs font-bold">Realistic</div>
            <div className="text-[10px] text-stone-400 mt-1">Demanding but manageable</div>
          </button>

          <button
            onClick={() => onUpdateSettings({ difficulty: 'hardcore' })}
            className={`p-3 rounded-xl border text-left transition-all ${
              settings.difficulty === 'hardcore'
                ? 'bg-rose-950 border-rose-500 text-rose-100 font-semibold'
                : 'bg-stone-900 border-stone-700 text-stone-400'
            }`}
          >
            <div className="text-xs font-bold">Hardcore</div>
            <div className="text-[10px] text-stone-400 mt-1">Harder nights, less predictable</div>
          </button>
        </div>
      </div>

      {/* Section 3: Nighttime Simulation Disclosure */}
      <div className="p-4 rounded-2xl bg-indigo-950/30 border border-indigo-800/40 space-y-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center space-x-2">
            <Bell className="w-4 h-4 text-indigo-400" />
            <label htmlFor="night-alerts-toggle" className="text-xs font-bold text-indigo-200">Night alerts</label>
          </div>
          <input
            type="checkbox"
            id="night-alerts-toggle"
            checked={settings.nighttimeAlertsEnabled}
            onChange={(e) => onUpdateSettings({ nighttimeAlertsEnabled: e.target.checked })}
            className="accent-indigo-500 w-5 h-5 rounded cursor-pointer"
          />
        </div>
        <p className="text-[11px] text-stone-300 leading-relaxed">
          The baby wakes at night either way. With this on, you get an alert when they wake during night hours ({settings.nighttimeQuietStartHour}:00–{settings.nighttimeQuietEndHour}:00).
        </p>
        
        <p className="text-[11px] text-stone-400">Night alerts appear in Parenthood while it is open. No notifications are sent after you close it.</p>
      </div>

      {/* Install on this phone (M9) */}
      {!isInstalled() && (
        <div className="p-4 rounded-2xl bg-stone-800/40 border border-stone-700/60 flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center space-x-2 text-xs font-bold text-stone-200">
              <Download className="w-4 h-4 text-teal-400" />
              <span>Add to Home Screen</span>
            </div>
            <p className="text-[10px] text-stone-400 leading-relaxed">
              {isIOSDevice()
                ? 'On iPhone/iPad: tap Share, then "Add to Home Screen". Opens full-screen on this device.'
                : canPromptInstall()
                  ? 'Installs Parenthood like an app: full-screen and works offline after the first online visit.'
                  : 'Use your browser menu → "Install app" / "Add to Home Screen". (The button appears here when the browser allows a direct prompt.)'}
            </p>
          </div>
          {canPromptInstall() && (
            <button onClick={() => promptInstall()} className="shrink-0 px-2.5 py-1 rounded-lg text-[10px] font-semibold border bg-teal-700 border-teal-600 text-white">Install</button>
          )}
        </div>
      )}

      {/* Section 4: Audio Cues Toggle */}
      <div className="p-4 rounded-2xl bg-stone-800/40 border border-stone-700/60 flex items-center justify-between">
        <div className="space-y-0.5">
          <div className="flex items-center space-x-2 text-xs font-bold text-stone-200">
            {settings.soundEffectsEnabled ? <Volume2 className="w-4 h-4 text-teal-400" /> : <VolumeX className="w-4 h-4 text-stone-400" />}
            <span>Sounds</span>
          </div>
          <p className="text-[10px] text-stone-400">Chimes, coos and alert tones</p>
        </div>
        <input
          type="checkbox"
          aria-label="Sounds"
          checked={settings.soundEffectsEnabled}
          onChange={(e) => onUpdateSettings({ soundEffectsEnabled: e.target.checked })}
          className="accent-teal-500 w-5 h-5 rounded cursor-pointer"
        />
      </div>

      {backupControls}

      {/* Section 5: Reset Simulation */}
      <div className="p-4 rounded-2xl bg-rose-950/20 border border-rose-900/40 space-y-3">
        <div className="flex items-center space-x-2 text-xs font-bold text-rose-300">
          <RotateCcw className="w-4 h-4" />
          <span>Delete this simulation</span>
        </div>
        <p className="text-[11px] text-stone-400">
          Deletes the baby, caregivers, timeline and journal from this browser and starts over. There is no automatic cloud backup. Download a backup first if you want to keep or move this simulation.
        </p>
        <button
          onClick={() => {
            if (window.confirm("Are you sure you want to reset this baby simulation and start over?")) {
              onResetSimulation();
            }
          }}
          className="w-full py-2.5 px-4 rounded-xl bg-rose-900/60 hover:bg-rose-800 text-rose-100 font-semibold text-xs border border-rose-700"
        >
          Delete and start over
        </button>
      </div>

      {/* Developer mode */}
      <div className="p-4 rounded-2xl bg-stone-800/20 border border-stone-800 flex items-center justify-between">
        <div className="space-y-0.5">
          <div className="flex items-center space-x-2 text-xs font-bold text-stone-400">
            <Zap className="w-4 h-4 text-stone-400" />
            <label htmlFor="testing-tools-toggle">Testing tools</label>
          </div>
          <p className="text-[11px] text-stone-400">Adds speed and pause controls for trying things out. Faster days make your journal and reports less realistic.</p>
        </div>
        <input
          type="checkbox"
          id="testing-tools-toggle"
          checked={settings.developerMode}
          onChange={(e) => onUpdateSettings({ developerMode: e.target.checked })}
          className="accent-stone-500 w-5 h-5 rounded cursor-pointer"
        />
      </div>

      {/* About & disclaimer */}
      <div className="pt-2 pb-4 text-[10px] text-stone-400 space-y-2 px-1">
        <p className="font-semibold text-stone-400 text-center">Parenthood</p>
        <p className="leading-relaxed">{DISCLAIMER_LONG}</p>
      </div>

    </div>
  );
};
