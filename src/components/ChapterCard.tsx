/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { Baby } from '../types';
import { CHAPTERS, chapterNumber } from '../simulation/chapters';
import { getDevelopmentalStage } from '../simulation/engine';
import { appearanceOf } from '../scene/appearance';
import { BabyFigure } from '../scene/BabyFigure';
import { soundFx } from '../utils/audio';
import { FullScene } from './FullScene';
import { primaryButton } from './ui';

/** Turns the page to a new part of the story. */
export const ChapterCard: React.FC<{ baby: Baby; index: number; onClose: () => void }> = ({ baby, index, onClose }) => {
  const c = CHAPTERS[index];
  useEffect(() => soundFx.playFanfare(), []);
  return (
    <FullScene label={`${chapterNumber(index)}: ${c.title}`} onEscape={onClose} className="overflow-y-auto">
      <div className="min-h-full w-full max-w-xl mx-auto px-6 py-8 flex flex-col justify-center">
        <svg viewBox="-130 -118 260 236" className="story-in w-full max-h-[42dvh]" aria-hidden="true">
          <circle r="112" fill="#59509a" /><circle r="96" fill="#6a5a9c" />
          <g transform="scale(.82) translate(0 4)"><BabyFigure look={appearanceOf(baby)} mood={index > 2 ? 'playful' : 'quiet_alert'} stage={getDevelopmentalStage(c.from)} /></g>
        </svg>
        <p className="story-in mt-6 font-story text-xl text-lamp">{chapterNumber(index)}</p>
        <h2 className="story-in text-4xl sm:text-5xl font-bold leading-tight">{c.title}</h2>
        <p className="story-in mt-3 text-lg leading-relaxed text-stone-200">{c.text}</p>
        <button type="button" data-autofocus onClick={onClose} className={`${primaryButton} mt-8 [overflow-wrap:anywhere]`}>Back to {baby.name}</button>
      </div>
    </FullScene>
  );
};
