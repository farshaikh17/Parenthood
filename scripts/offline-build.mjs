import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

/** @returns {import('vite').Plugin} */
export function offlineBuild() {
  let together = '';
  return {
    name: 'parenthood-offline-build',
    apply: 'build',
    // The one address the app may talk to, and only if this build knows where two phones meet
    configResolved(config) { together = config.env.VITE_TOGETHER_URL ? ` ${new URL(config.env.VITE_TOGETHER_URL).origin.replace(/^http/, "ws")}` : ''; },
    transformIndexHtml: {
      order: 'pre',
      handler() {
        return [{
          tag: 'meta',
          attrs: {
            'http-equiv': 'Content-Security-Policy',
            content: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'${together}; worker-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'`,
          },
          injectTo: 'head-prepend',
        }];
      },
    },
    writeBundle: {
      order: 'post',
      handler({ dir }, bundle) {
        const files = [...new Set([
          'index.html', 'privacy.html', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png',
          ...Object.keys(bundle).filter(file => !file.endsWith('.map')),
        ])].sort();
        const root = resolve(dir || 'dist');
        const template = readFileSync(new URL('./sw.template.js', import.meta.url), 'utf8');
        const hash = createHash('sha256').update(template);
        for (const file of files) hash.update(file).update(readFileSync(resolve(root, file)));
        const worker = template.replace('__PARENTHOOD_REVISION__', hash.digest('hex').slice(0, 16))
          .replace('__PARENTHOOD_PRECACHE__', JSON.stringify(files));
        writeFileSync(resolve(root, 'sw.js'), worker);
      },
    },
  };
}
