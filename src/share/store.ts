/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { decodeBackup, encodeBackup } from '../backup/backup';
import type { AppSavedData } from '../simulation/storage';

/** Where two phones meet. Empty until the service is running, and then nothing about sharing is shown. */
export const TOGETHER_URL: string = (import.meta.env.VITE_TOGETHER_URL ?? '').replace(/\/$/, '');
export const TOGETHER_SOCKET = `${TOGETHER_URL.replace(/^http/, 'ws')}/together`;

export interface Share { secret: string; v: number }
const KEY = 'parenthood_share_v1', BASE = 'parenthood_share_base_v1';
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function readShare(s: Store): Share | null {
  try {
    const x = JSON.parse(s.getItem(KEY) ?? 'null');
    return x && typeof x.secret === 'string' && Number.isInteger(x.v) ? { secret: x.secret, v: x.v } : null;
  } catch { return null; }
}
/** The last copy both phones had. Without it, combining still works, only less finely. */
export function readBase(s: Store): AppSavedData | null {
  try { const raw = s.getItem(BASE); return raw ? decodeBackup(raw, false) : null; } catch { return null; }
}
export function writeShare(s: Store, share: Share, base?: AppSavedData) {
  s.setItem(KEY, JSON.stringify(share));
  if (base) try { s.setItem(BASE, encodeBackup(base)); } catch { try { s.removeItem(BASE); } catch { /* nothing more to do */ } }
}
export function clearShare(s: Store) { for (const k of [KEY, BASE]) try { s.removeItem(k); } catch { /* blocked storage holds nothing */ } }
