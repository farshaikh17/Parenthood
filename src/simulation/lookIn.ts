/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Baby, BabyState, Parent, SimulationSettings } from '../types';
import { SimulationEngine } from './engine';
import { INITIAL_MILESTONES } from './initialData';

/**
 * An estimate of when the baby will next want someone, found by running the simulation
 * forward with nobody stepping in. Null when they need someone now, or not for eight hours.
 */
export function nextLookIn(baby: Baby, state: BabyState, parents: Parent[], activeParentId: string, settings: SimulationSettings): number | null {
  const wants = (s: BabyState) => !s.isSleeping && (s.comfort < 65 || s.hunger > 60 || s.sleepiness > 70);
  if (wants(state)) return null;
  const step = 5 * 60_000;
  let b = baby, s = state, p = parents, sim = { ...settings, isPaused: false };
  for (let t = step; t <= 8 * 3_600_000; t += step) {
    const r = SimulationEngine.tick(b, s, p, activeParentId, sim, step, [], INITIAL_MILESTONES);
    b = r.nextBaby; s = r.nextState; p = r.nextParents;
    sim = { ...sim, simulatedTimeMs: sim.simulatedTimeMs + step };
    if (wants(s)) return sim.simulatedTimeMs;
  }
  return null;
}
