/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { isAcknowledgementOnly } from '../simulation/eventOutcomes';
import React, { useState } from 'react';
import { CareActionRecord, SimulationEvent } from '../types';
import { page, quietButton } from '../components/ui';

interface EventHistoryScreenProps {
  events: SimulationEvent[];
  actions: CareActionRecord[];
  onResolveEvent: (id: string) => void;
}

const ACTION_LABELS: Record<string, string> = {
  feed: 'Milk', feed_solids: 'Solid food', burp: 'Burp', change_diaper: 'Nappy', cuddle: 'Cuddle',
  rock: 'Rocking', put_to_sleep: 'Down in the cot', tummy_time: 'Tummy time', bathe: 'Bath',
  observe: 'A closer look', parent_break: 'Break', play: 'Playing', outing: 'A walk',
};
const actionLabel = (type: string) => ACTION_LABELS[type] ?? type.replace(/_/g, ' ');

export const EventHistoryScreen: React.FC<EventHistoryScreenProps> = ({
  events,
  actions,
  onResolveEvent
}) => {
  const [openWhy, setOpenWhy] = useState<Record<string, boolean>>({});

  // Combine and sort chronological log
  const combinedTimeline = [
    ...events.map(e => ({
      id: e.id,
      timestamp: e.timestamp,
      itemType: 'event' as const,
      eventType: e.type,
      title: e.title,
      description: e.description,
      educationalNote: e.educationalNote,
      severity: e.severity,
      resolved: e.resolved,
      acknowledgedOnly: isAcknowledgementOnly(e),
    })),
    ...actions.map(a => ({
      id: a.id,
      timestamp: a.timestamp,
      itemType: 'action' as const,
      eventType: undefined,
      title: a.source === 'autopilot' ? `${actionLabel(a.actionType)} (while you were away)` : actionLabel(a.actionType),
      description: a.details,
      educationalNote: undefined,
      severity: 'info' as const,
      resolved: true,
      actionType: a.actionType,
    }))
  ].sort((a, b) => b.timestamp - a.timestamp);

  // Grouped by calendar day, newest first
  const days: { label: string; items: typeof combinedTimeline }[] = [];
  for (const item of combinedTimeline) {
    const label = new Date(item.timestamp).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' });
    if (days.at(-1)?.label !== label) days.push({ label, items: [] });
    days.at(-1)!.items.push(item);
  }

  return (
    <div className={page}>
      <h2 className="sr-only">What happened</h2>
      {days.length === 0 && <p className="py-10 text-lg text-stone-300">Nothing has happened yet. Everything you do, and everything the baby does, will be listed here.</p>}
      {days.map(day => (
        <section key={day.label} className="pb-6">
          <h3 className="py-2 text-lg font-bold">{day.label}</h3>
          <ol className="space-y-4">
            {day.items.map(item => (
              <li key={item.id} className="grid grid-cols-[4.75rem_1fr] gap-3 text-base">
                <time className="text-stone-300 whitespace-nowrap">{new Date(item.timestamp).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time>
                <div className={`min-w-0 ${item.itemType === 'event' && !item.resolved ? 'border-l-4 border-lamp pl-3' : ''}`}>
                  <p className={`font-bold ${item.itemType === 'event' ? 'font-story' : ''}`}>{item.title}</p>
                  <p className="leading-snug text-stone-300">{item.description}</p>
                  {item.itemType === 'event' && item.acknowledgedOnly && <p className="text-sm text-stone-300">Acknowledged. No care outcome recorded.</p>}
                  {item.itemType === 'event' && item.educationalNote && (
                    <>
                      <button type="button" aria-expanded={!!openWhy[item.id]} onClick={() => setOpenWhy(prev => ({ ...prev, [item.id]: !prev[item.id] }))} className="min-h-11 text-teal-300 underline underline-offset-4">{openWhy[item.id] ? 'Hide' : 'Why did this happen?'}</button>
                      {openWhy[item.id] && <p className="pb-2 leading-relaxed">{item.educationalNote}</p>}
                    </>
                  )}
                  {item.itemType === 'event' && !item.resolved && <div><button type="button" onClick={() => onResolveEvent(item.id)} className={`${quietButton} mt-1`}>Got it</button></div>}
                </div>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
};
