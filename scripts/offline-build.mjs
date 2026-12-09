import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

/** @returns {import('vite').Plugin} */
export function offlineBuild() {
  return {
    name: 'parenthood-offline-build',
    apply: 'build',
    writeBundle: {
      order: 'post',
      handler({ dir }, bundle) {
        const files = [...new Set([
          'index.html', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png',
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
