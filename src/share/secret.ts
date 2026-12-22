/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * One secret joins two phones. Everything else is worked out from it: the name of the
 * meeting place, the password for it, and the key that locks the baby. The service in
 * the middle sees the first two and never the key, so it can't read what it passes on.
 */
const LETTERS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // no I, L, O or U, so it can be read aloud
const LENGTH = 20; // 100 bits

export interface Keys { room: string; pass: string; key: CryptoKey }

export function newSecret(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(LENGTH)), b => LETTERS[b & 31]).join('');
}

export const spaced = (secret: string) => secret.match(/.{4}/g)!.join('-');

export const inviteLink = (secret: string, page: string) => `${page.split('#')[0]}#join=${spaced(secret)}`;

/** Takes a code however it was typed, or a whole invitation with the link in it. Null if there's no code there. */
export function readCode(text: string): string | null {
  const linked = text.match(/#join=([0-9a-z-]+)/i)?.[1] ?? text;
  const code = linked.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  return code.length === LENGTH && [...code].every(c => LETTERS.includes(c)) ? code : null;
}

const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');

export async function keysFrom(secret: string): Promise<Keys> {
  const words = new TextEncoder();
  const root = await crypto.subtle.importKey('raw', words.encode(secret), 'HKDF', false, ['deriveBits', 'deriveKey']);
  const how = (info: string) => ({ name: 'HKDF', hash: 'SHA-256', salt: words.encode('parenthood-together-v1'), info: words.encode(info) });
  const [room, pass, key] = await Promise.all([
    crypto.subtle.deriveBits(how('room'), root, 128),
    crypto.subtle.deriveBits(how('pass'), root, 256),
    crypto.subtle.deriveKey(how('key'), root, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']),
  ]);
  return { room: hex(room), pass: hex(pass), key };
}

const through = async (bytes: Uint8Array<ArrayBuffer>, stream: CompressionStream | DecompressionStream) =>
  new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

/** Squeezed, then locked. The first byte says whether this browser could squeeze. */
export async function seal(key: CryptoKey, value: unknown): Promise<string> {
  const plain = new TextEncoder().encode(JSON.stringify(value));
  const small = typeof CompressionStream === 'function';
  const body = small ? await through(plain, new CompressionStream('gzip')) : plain;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const locked = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, body));
  const out = new Uint8Array(13 + locked.length);
  out[0] = small ? 1 : 0; out.set(iv, 1); out.set(locked, 13);
  let text = '';
  for (let i = 0; i < out.length; i += 8192) text += String.fromCharCode(...out.subarray(i, i + 8192));
  return btoa(text);
}

export async function open(key: CryptoKey, sealed: string): Promise<unknown> {
  const all = Uint8Array.from(atob(sealed), c => c.charCodeAt(0));
  const plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.subarray(1, 13) }, key, all.subarray(13)));
  return JSON.parse(new TextDecoder().decode(all[0] ? await through(plain, new DecompressionStream('gzip')) : plain));
}
