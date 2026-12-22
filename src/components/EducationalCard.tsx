/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ContentItem, EDUCATION_BADGE } from '../content/copy';

interface EducationalCardProps {
  item: ContentItem;
}

const STATUS_LABEL: Record<ContentItem['status'], string> = {
  heuristic: 'Describes how the simulation works — not a claim about real babies.',
  general: 'General information, written cautiously. Not medical advice.',
  reviewed: 'Checked against the sources listed below. Still not medical advice.'
};

/** One thing worth knowing. Closed until asked for. */
export const EducationalCard: React.FC<EducationalCardProps> = ({ item }) => (
  <details className="border-l-4 border-teal-500 pl-4 py-1">
    <summary className="cursor-pointer min-h-11 text-base">
      <span className="font-story text-lg font-bold">{item.title}</span>
      <span className="block text-stone-300 leading-relaxed">{item.summary}</span>
    </summary>
    <div className="mt-2 space-y-3 text-base leading-relaxed">
      <p>{item.body}</p>
      <p className="text-sm text-stone-300">{EDUCATION_BADGE}. {STATUS_LABEL[item.status]}</p>
      {item.sources.length > 0 && (
        <ul className="text-sm space-y-1">
          {item.sources.map(s => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer" className="underline underline-offset-2 text-stone-200">{s.label}</a></li>)}
        </ul>
      )}
    </div>
  </details>
);
