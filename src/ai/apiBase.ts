import { experimentalCloud } from '../cloudFeatures';

export { experimentalCloud as aiEnabled };
/** Production never includes an experimental service URL. */
export const API_BASE = experimentalCloud
  ? import.meta.env.VITE_API_BASE || import.meta.env.VITE_WORKER_URL || ''
  : '';
