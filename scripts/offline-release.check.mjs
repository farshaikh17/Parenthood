import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const dist = new URL('../dist/', import.meta.url);
const worker = await readFile(new URL('sw.js', dist), 'utf8');
const app = new URL('https://example.test/Parenthood/');
const html = await readFile(new URL('index.html', dist), 'utf8');

/** A controlled model of the service-worker lifecycle, not a browser-install test. */
function harness({failPrecache = false} = {}) {
  const handlers = new Map();
  const stores = new Map([['mianro-cache', new Map()], ['parenthood-shell:/Parenthood/:old', new Map()], ['parenthood-shell:/elsewhere/:old', new Map()]]);
  const fname = x => typeof x === 'string' ? x : x.url;
  const open = async name => {
    const store = stores.get(name) || new Map();
    stores.set(name, store);
    return {
      async addAll(reqs) {
        if (failPrecache) throw new Error('asset unavailable');
        for (const req of reqs) {
          const url = new URL(req.url);
          assert.equal(url.origin, app.origin);
          assert.ok(url.pathname.startsWith(app.pathname));
          store.set(req.url, new Response(await readFile(new URL(url.pathname.slice(app.pathname.length), dist))));
        }
      },
      async match(req) { return store.get(fname(req))?.clone(); },
    };
  };
  const actions = {skipWaiting: 0, claims: 0, network: 0};
  vm.runInNewContext(worker, {
    URL, Request, caches: {open, keys: async () => [...stores.keys()], delete: async key => stores.delete(key)},
    fetch: async () => {actions.network++; throw new Error('offline');},
    self: {registration:{scope:app.href}, addEventListener:(name,fn)=>handlers.set(name,fn), skipWaiting:async()=>{actions.skipWaiting++;}, clients:{claim:async()=>{actions.claims++;}}},
  });
  const lifecycle = name => new Promise((resolve,reject)=>handlers.get(name)({waitUntil:p=>p.then(resolve,reject)}));
  const respond = (pathname, mode='cors', method='GET') => {
    let pending;
    handlers.get('fetch')({request:{url:new URL(pathname,app).href,mode,method},respondWith:p=>{pending=p;}});
    return pending;
  };
  return {actions, stores, lifecycle, respond};
}

test('first install precaches the built page and all its hashed JS and CSS under the Pages subpath',async()=>{
  const h=harness(); await h.lifecycle('install'); await h.lifecycle('activate');
  const page=await (await h.respond('?home=1','navigate')).text();
  assert.equal(page,html);
  const assets=[...html.matchAll(/(?:src|href)="\.\/(assets\/[^"]+)"/g)].map(m=>m[1]);
  assert.ok(assets.some(x=>x.endsWith('.js')) && assets.some(x=>x.endsWith('.css')));
  for(const asset of assets) assert.ok((await (await h.respond(asset)).text()).length > 100);
  assert.equal(h.actions.network,0);
  assert.equal(h.actions.claims,1);
  assert.ok(h.stores.has('mianro-cache') && h.stores.has('parenthood-shell:/elsewhere/:old'));
  assert.ok(!h.stores.has('parenthood-shell:/Parenthood/:old'));
});

test('a failed upgrade does not take over, and unrelated requests are untouched',async()=>{
  const h=harness({failPrecache:true});
  await assert.rejects(h.lifecycle('install'),/asset unavailable/);
  assert.equal(h.actions.skipWaiting,0);
  assert.ok(h.stores.has('parenthood-shell:/Parenthood/:old'));
  assert.equal(h.respond('api/gemini/explain-event','cors','POST'),undefined);
  assert.equal(h.respond('/other-app/','navigate'),undefined);
  assert.equal(h.respond('https://else.test/external','navigate'),undefined);
});

test('release metadata installs in the same path and has local icons, no external fonts or server executable',async()=>{
  const manifest=JSON.parse(await readFile(new URL('manifest.webmanifest',dist),'utf8'));
  assert.equal(manifest.start_url,'./'); assert.equal(manifest.scope,'./');
  assert.ok(!html.includes('fonts.googleapis.com'));
  for(const icon of manifest.icons) {
    const png=await readFile(new URL(icon.src,dist));
    const size=Number(icon.sizes.split('x')[0]);
    assert.equal(png.readUInt32BE(16),size);
    assert.equal(png.readUInt32BE(20),size);
  }
  await assert.rejects(readFile(new URL('server.cjs',dist)),{code:'ENOENT'});
  const jsPath=html.match(/src="\.\/(assets\/[^"]+\.js)"/)?.[1];
  assert.ok(jsPath);
  const js=await readFile(new URL(jsPath,dist),'utf8');
  assert.ok(!js.includes('cloud-config-should-never-ship.example'));
});

test('privacy and support are public static content and available offline under a repository subpath', async () => {
  assert.match(html, /Content-Security-Policy/i);
  const h = harness();
  await h.lifecycle('install');
  const response = await h.respond('privacy.html', 'navigate');
  const notice = await response.text();
  assert.match(notice, /Privacy and support/);
  assert.match(notice, /does not describe any future Android package/);
  assert.equal(h.actions.network, 0);
});

test('the public share card ships with truthful metadata and stays out of the offline cache', async () => {
  const root = 'https://farshaikh17.github.io/Parenthood/';
  assert.ok(html.includes(`rel="canonical" href="${root}"`));
  assert.ok(html.includes(`property="og:image" content="${root}parenthood-preview.jpg"`));
  assert.match(html, /property="og:image:alt" content="[^"]+"/);
  assert.match(html, /offline access after the first visit/);
  const card = await readFile(new URL('parenthood-preview.jpg', dist));
  assert.equal(card.readUInt16BE(0), 0xffd8);
  assert.ok(card.length < 180000, 'share card stays lightweight');
  assert.ok(!worker.includes('parenthood-preview.jpg'), 'no added offline cache download');
});

test('the quiet page opens offline with everything it needs, from a link to any scene, and has its own share card', async () => {
  const h = harness();
  await h.lifecycle('install');
  const file = await readFile(new URL('quiet.html', dist), 'utf8');
  for (const link of ['quiet.html#train', 'quiet.html?from=friend#sea', 'quiet#rain']) assert.equal(await (await h.respond(link, 'navigate')).text(), file);
  const assets = [...file.matchAll(/(?:src|href)="\.\/(assets\/[^"]+)"/g)].map(m => m[1]);
  assert.ok(assets.length >= 3);
  for (const asset of assets) assert.ok((await (await h.respond(asset)).text()).length > 100);
  assert.equal(h.actions.network, 0);
  assert.match(file, /Content-Security-Policy/);
  assert.ok(file.includes('content="https://farshaikh17.github.io/Parenthood/quiet-preview.jpg"') && !file.includes('parenthood-preview'));
  const card = await readFile(new URL('quiet-preview.jpg', dist));
  assert.equal(card.readUInt16BE(0), 0xffd8);
  assert.ok(card.length < 180000 && !worker.includes('quiet-preview.jpg'));
});
