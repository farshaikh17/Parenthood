/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, '');
const plain = (s: string) => s.replace(/[\r\n]+/g, ' ').replace(/([\\;,])/g, '\\$1');

/** Long lines are folded at 75 bytes, never in the middle of a letter. */
function fold(line: string): string {
  const size = new TextEncoder();
  let out = '', width = 0;
  for (const ch of line) {
    const w = size.encode(ch).length;
    if (width + w > 73) { out += '\r\n '; width = 1; }
    out += ch; width += w;
  }
  return out;
}

/** One calendar entry with an alarm. Made on the device, so nothing has to be sent anywhere to remind you. */
export function reminderFile(name: string, atMs: number, nowMs: number, url: string): string {
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Parenthood//Reminder//EN', 'BEGIN:VEVENT',
    `UID:${nowMs}-${Math.random().toString(36).slice(2, 10)}@parenthood`, `DTSTAMP:${stamp(nowMs)}`, `DTSTART:${stamp(atMs)}`, `DTEND:${stamp(atMs + 10 * 60_000)}`,
    `SUMMARY:Look in on ${plain(name)}`, `DESCRIPTION:${plain(`A pretend baby, a real reminder. ${name} will probably be awake about now.`)}`, `URL:${url}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Parenthood', 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', '',
  ].map(fold).join('\r\n');
}

export function download(content: string, type: string, filename: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
