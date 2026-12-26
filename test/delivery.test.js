// How pages and files travel: what may be cached and for how long, what is
// compressed, and what counts against the rate limit.
//
// Built as production, because that is where every one of these applies and
// the rest of the suite runs with them off.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import zlib from 'node:zlib';
import { buildApp } from '../src/app.js';
import { createAssets } from '../src/lib/assets.js';
import { cleanupDir, makeTestDb, seedTestCatalogue, testConfig } from './helpers.js';
import { login, makeStaffUser } from './staff-helpers.js';

let app;
let db;
let dir;
let config;

before(async () => {
  ({ config, dir } = testConfig({
    NODE_ENV: 'production',
    TRUST_PROXY: 'true',
    PUBLIC_URL: 'https://library.example.gr',
    RATE_LIMIT_PER_MINUTE: '40',
  }));
  db = makeTestDb();
  seedTestCatalogue(db);
  await makeStaffUser(db);
  app = await buildApp({ config, db, logger: false });
  await app.ready();
});

after(async () => {
  await app.close();
  db.close();
  cleanupDir(dir);
});

/** The headers Nginx adds in front of the application. */
const proxied = (address) => ({ 'x-forwarded-proto': 'https', 'x-forwarded-for': address });

/** A request from a visitor nobody has seen before, unless told otherwise. */
let visitor = 0;
const get = (url, headers = {}) =>
  app.inject({ url, headers: { ...proxied(`203.0.113.${(visitor += 1)}`), ...headers } });

const stylesheetOf = (body) => body.match(/href="(\/assets\/css\/[^"]+)"/)[1];

describe('caching', () => {
  it('keeps a stylesheet for a year when the address says which version it is', async () => {
    const href = stylesheetOf((await get('/')).body);
    assert.match(href, /\?v=[\w-]{10}$/);
    assert.equal((await get(href)).headers['cache-control'], 'public, max-age=31536000, immutable');
  });

  it('keeps it only an hour under an address with no version, or an old one', async () => {
    for (const href of ['/assets/css/next.css', '/assets/css/next.css?v=outofdate1']) {
      assert.equal((await get(href)).headers['cache-control'], 'public, max-age=3600');
    }
  });

  it('gives a changed file a new address', () => {
    const root = fs.mkdtempSync(path.join(dir, 'assets-'));
    fs.writeFileSync(path.join(root, 'a.css'), 'one');
    const before = createAssets(root).url('a.css');
    fs.writeFileSync(path.join(root, 'a.css'), 'two');
    assert.notEqual(createAssets(root).url('a.css'), before);
  });

  it('never lets the browser keep a staff page, so Back after signing out shows nothing', async () => {
    const session = await login(app, { headers: proxied('192.0.2.5') });
    const page = await session.get('/staff/borrowers');
    assert.equal(page.statusCode, 200);
    assert.equal(page.headers['cache-control'], 'no-store');
  });
});

describe('compression', () => {
  it('compresses public pages', async () => {
    const plain = await get('/books');
    const packed = await get('/books', { 'accept-encoding': 'br' });
    assert.equal(packed.headers['content-encoding'], 'br');
    assert.equal(zlib.brotliDecompressSync(packed.rawPayload).toString(), plain.body);
    assert.ok(packed.rawPayload.length < plain.rawPayload.length / 3);
  });

  it('leaves staff pages alone, which hold private text beside text from the address', async () => {
    const session = await login(app, { headers: proxied('192.0.2.5') });
    const page = await session.get('/staff/search?q=a', { 'accept-encoding': 'br' });
    assert.equal(page.statusCode, 200);
    assert.equal(page.headers['content-encoding'], undefined);
  });
});

describe('rate limiting', () => {
  const from = { 'x-forwarded-for': '198.51.100.7' };

  it('does not count images and stylesheets, which one page asks for by the dozen', async () => {
    for (let i = 0; i < 60; i += 1) {
      const { statusCode } = await get('/assets/js/app.js', from);
      assert.equal(statusCode, 200, `refused after ${i} files`);
    }
    assert.equal((await get('/', from)).statusCode, 200);
  });

  it('still limits pages', async () => {
    let last;
    for (let i = 0; i < 45; i += 1) last = await get('/healthz', from);
    assert.equal(last.statusCode, 429);
  });
});
