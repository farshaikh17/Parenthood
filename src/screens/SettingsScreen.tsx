/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { SimulationSettings } from '../types';
import { Choices, Section, Toggle, page, quietButton } from '../components/ui';
import { DISCLAIMER_LONG, TIME_MODEL_EXPLAINER } from '../content/copy';
import { estimateRealDays } from '../simulation/clock';
import { sendLink } from '../utils/send';
import { canPromptInstall, isIOSDevice, isInstalled, onInstallAvailabilityChange, promptInstall } from '../pwa/install';

interface SettingsScreenProps {
  settings: SimulationSettings;
  onUpdateSettings: (newSettings: Partial<SimulationSettings>) => void;
  /** The baby's name, once there is one. */
  babyName?: string;
  roomChoices?: React.ReactNode;
  onResetSimulation: (keepBook: boolean) => void;
  backupControls?: React.ReactNode;
  tellUs?: React.ReactNode;
  together?: React.ReactNode;
  shared?: boolean;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings,
  onUpdateSettings,
  babyName,
  roomChoices,
  onResetSimulation,
  backupControls,
  tellUs,
  together,
  shared = false,
}) => {
  const [installTick, setInstallTick] = useState(0);
  useEffect(() => onInstallAvailabilityChange(() => setInstallTick(t => t + 1)), []);
  void installTick;
  const [sent, setSent] = useState('');
  return (
    <div className={page}>
      <h2 className="sr-only">Settings</h2>
      {roomChoices}
      <Section title="Measurement units">
        <Choices label="Measurement units" value={settings.unitSystem} onPick={unitSystem => onUpdateSettings({ unitSystem })} options={[{ key: 'imperial', label: 'Imperial', note: 'Pounds, inches, fl oz' }, { key: 'metric', label: 'Metric', note: 'Kilograms, cm, ml' }]} />
      </Section>
      <Section title="Difficulty">
        <Choices label="Difficulty" value={settings.difficulty} onPick={difficulty => onUpdateSettings({ difficulty })} options={[{ key: 'realistic', label: 'Realistic', note: 'Demanding but manageable' }, { key: 'hardcore', label: 'Hardcore', note: 'Harder nights, slower to settle' }]} />
      </Section>

      <Toggle label="Sounds" note="The baby, the room, the music box and care." checked={settings.soundEffectsEnabled} onChange={soundEffectsEnabled => onUpdateSettings({ soundEffectsEnabled })} />
      <Toggle id="away-care-toggle" label="Someone covers while the app is closed" checked={settings.awayAutopilotEnabled} onChange={awayAutopilotEnabled => onUpdateSettings({ awayAutopilotEnabled })}
        note="Your baby's day carries on when you're away. With this on, a simulated carer handles the basics, slowly, and leaves the last stretch to you. It's all in the Timeline. With it off, nobody does." />
      <Toggle id="night-alerts-toggle" label="Night alerts" checked={settings.nighttimeAlertsEnabled} onChange={nighttimeAlertsEnabled => onUpdateSettings({ nighttimeAlertsEnabled })}
        note={`A dark screen, and whatever the baby is doing, when they wake between ${settings.nighttimeQuietStartHour}:00 and ${settings.nighttimeQuietEndHour}:00. Only while Parenthood is open; nothing is sent after you close it. While the baby sleeps, the room can put a reminder in your calendar instead.`} />

      <Section title="How time works" note={TIME_MODEL_EXPLAINER}>
        <p className="text-base text-stone-300">At this pace, the first year takes about {estimateRealDays(settings.compressionSchedule)} real days.</p>
      </Section>

      {!isInstalled() && (
        <Section title="Add to your home screen" note={
          isIOSDevice() ? 'On iPhone or iPad, tap Share, then "Add to Home Screen". It opens full screen and works offline.'
            : canPromptInstall() ? 'Opens full screen, and works offline after the first visit.'
              : 'In your browser menu, choose "Install app" or "Add to Home Screen".'}>
          {canPromptInstall() && <button type="button" onClick={() => promptInstall()} className={quietButton}>Install</button>}
        </Section>
      )}

      <Section title="Just sit for a while" note={`Six quiet places with nothing to look after, and a timer if you want to nod off.${babyName ? ` ${babyName} counts as you being away.` : ''}`}>
        <a href="./quiet.html" className={`${quietButton} inline-flex items-center`}>Find a seat</a>
      </Section>
      <Section title="Send Parenthood to someone" note="It's free for everyone. They'd start with a baby of their own; yours stays here.">
        <button type="button" onClick={async () => setSent(await sendLink({ title: 'Parenthood', text: "A baby is about to need you, and they can't tell you why.", url: new URL('./', location.href).href }))} className={quietButton}>Send the link</button>
        <p role="status" className="text-base text-lamp empty:hidden">{sent}</p>
      </Section>
      {together}
      {backupControls}
      {tellUs}

      {!shared && <Toggle id="testing-tools-toggle" label="Testing tools" note="Speed and pause controls for trying things out. Faster days make the book and reports less realistic." checked={settings.developerMode} onChange={developerMode => onUpdateSettings({ developerMode })} />}
      {settings.developerMode && (
        <Choices label="Simulation speed" value={settings.isPaused ? null : settings.timeSpeed} onPick={timeSpeed => onUpdateSettings({ timeSpeed, isPaused: false })} options={[{ key: 1, label: 'Real time' }, { key: 60, label: '60 times' }, { key: 300, label: '300 times' }]} />
      )}

      <Section title="Start again" note={`${babyName ?? 'Your baby'}'s book goes on the shelf: the pictures, the film and the letter. You can't go back to looking after them, unless you download a backup first.`}>
        <button
          type="button"
          onClick={() => { if (window.confirm(`Put ${babyName ?? 'this baby'}'s book on the shelf and start again with a new baby?`)) onResetSimulation(true); }}
          className={quietButton}
        >
          Shelve the book and start again
        </button>
      </Section>
      <Section title="Delete and start over" note="Deletes this baby, the parents, the timeline and the book from this browser. Nothing goes on the shelf, but books already there stay.">
        <button
          type="button"
          onClick={() => { if (window.confirm('Delete this baby and everything recorded, and start over? This cannot be undone.')) onResetSimulation(false); }}
          className="min-h-11 px-5 rounded-full bg-rose-900 hover:bg-rose-800 text-rose-50 text-base font-semibold"
        >
          Delete and start over
        </button>
      </Section>

      <p className="pt-2 text-sm leading-relaxed text-stone-300">{DISCLAIMER_LONG}</p>
      <p className="pt-2 text-sm text-stone-300">Parenthood {__APP_VERSION__}</p>
    </div>
  );
};
