/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Baby, RoomStyle } from '../types';
import { appearanceOf } from '../scene/appearance';
import { seasonAt } from '../scene/outside';
import { Nursery } from '../scene/Nursery';
import { HANGS, roomOf, RUGS, WALLS } from '../scene/roomStyle';
import { Choices, Section } from './ui';

const CALM = { rooting: false, lipSmacking: false, kneesUp: false, heavyNappy: false, rubbingEyes: false, snuffly: false };
const options = <K extends string>(all: Record<K, { label: string } | string>) => (Object.keys(all) as K[]).map(key => { const v: { label: string } | string = all[key]; return { key, label: typeof v === 'string' ? v : v.label }; });

/** Do the room up, and see it straight away. */
export const RoomChoices: React.FC<{ baby: Baby; onChange: (room: RoomStyle) => void }> = ({ baby, onChange }) => {
  const room = roomOf(baby);
  return (
    <Section title={`${baby.name}'s room`}>
      <div className="relative h-56 rounded-2xl overflow-hidden" aria-hidden="true">
        <Nursery className="absolute inset-0 w-full h-full" look={appearanceOf(baby)} mood="quiet_alert" stage="newborn" cues={CALM} hour={12} season={seasonAt(Date.now())} room={room} sibling={baby.sibling} />
      </div>
      <p className="text-base font-semibold" aria-hidden="true">Walls</p>
      <Choices label="Walls" value={room.wall} onPick={wall => onChange({ ...room, wall })} options={options(WALLS)} />
      <p className="text-base font-semibold" aria-hidden="true">Rug</p>
      <Choices label="Rug" value={room.rug} onPick={rug => onChange({ ...room, rug })} options={options(RUGS)} />
      <p className="text-base font-semibold" aria-hidden="true">Hanging from the ceiling</p>
      <Choices label="Hanging from the ceiling" value={room.hang} onPick={hang => onChange({ ...room, hang })} options={options(HANGS)} />
    </Section>
  );
};
