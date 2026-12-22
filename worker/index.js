/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Room } from './room.js';
export { Room };

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    const room = pathname.match(/^\/together\/([0-9a-f]{32})$/)?.[1];
    if (!room) return env.ASSETS ? env.ASSETS.fetch(request) : new Response('Parenthood: together', { status: 200 });
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    // Only the app's own pages may connect from a browser
    const origin = request.headers.get('Origin') ?? '';
    if (!(env.ORIGINS ?? '').split(',').includes(origin)) return new Response('Not from here', { status: 403 });
    const ip = request.headers.get('CF-Connecting-IP') ?? 'local';
    if (env.KNOCKS && !(await env.KNOCKS.limit({ key: ip })).success) return new Response('Slow down', { status: 429 });
    return env.ROOMS.get(env.ROOMS.idFromName(room)).fetch(request);
  },
};
