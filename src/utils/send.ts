/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** Opens the phone's share sheet, or copies the link where there isn't one. Resolves to what to tell the person. */
export async function sendLink(link: { title: string; text: string; url: string }): Promise<string> {
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share(link); return ''; }
    await navigator.clipboard.writeText(link.url);
    return 'Link copied. Anyone can open it, free.';
  } catch (e) {
    return (e as Error)?.name === 'AbortError' ? '' : `Here's the link: ${link.url}`;
  }
}
