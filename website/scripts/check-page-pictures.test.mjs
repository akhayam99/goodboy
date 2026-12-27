import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { after, before, beforeEach, describe, it } from 'node:test';
import { createPictureCache } from './check-page/pictures/createPictureCache.mjs';
import { servePictures } from './check-page/pictures/servePictures.mjs';

const PICTURE = Buffer.from('a picture');

let server;
let origin;
let asked = [];
let failuresLeft = 0;
let waits = [];
let warnings = [];

const cacheOf = () =>
  createPictureCache({
    wait: async (ms) => waits.push(ms),
    warn: (text) => warnings.push(text),
  });

const pageWith = () => {
  const sent = [];
  const listeners = new Map();
  return {
    sent,
    listeners,
    cdp: {
      on: (method, listener) => listeners.set(method, listener),
      send: async (method, params) => sent.push({ method, params }),
    },
  };
};

before(async () => {
  server = createServer((request, response) => {
    asked.push(request.url);
    if (request.url === '/gone.webp') {
      response.writeHead(404).end();
      return;
    }
    if (failuresLeft > 0) {
      failuresLeft -= 1;
      response.writeHead(503).end();
      return;
    }
    response.writeHead(200, { 'content-type': 'image/webp' }).end(PICTURE);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  origin = `http://127.0.0.1:${server.address().port}`;
});

after(() => server.close());

beforeEach(() => {
  asked = [];
  failuresLeft = 0;
  waits = [];
  warnings = [];
});

describe('the pictures of a page check', () => {
  it('loads a picture that fails at the first two tries', async () => {
    failuresLeft = 2;
    const picture = await cacheOf().read({ url: `${origin}/providers.webp` });
    assert.equal(picture.status, 200);
    assert.equal(picture.type, 'image/webp');
    assert.equal(picture.body, PICTURE.toString('base64'));
    assert.deepEqual(waits, [1000, 3000]);
    assert.deepEqual(warnings, []);
  });

  it('still gives up on a picture that is not there, and says why', async () => {
    const url = `${origin}/gone.webp`;
    const picture = await cacheOf().read({ url });
    assert.equal(picture.status, 404);
    assert.equal(asked.length, 3);
    assert.deepEqual(warnings, [`check-page: ${url} did not load in 3 tries (HTTP 404)`]);
  });

  it('gives up on a host that does not answer', async () => {
    const cache = createPictureCache({
      load: async () => {
        throw new Error('fetch failed');
      },
      wait: async () => undefined,
      warn: (text) => warnings.push(text),
    });
    assert.equal((await cache.read({ url: 'https://acme.test/a.webp' })).status, 404);
    assert.match(warnings[0], /\(fetch failed\)$/);
  });

  it('asks for a picture once however many widths and themes show it', async () => {
    const cache = cacheOf();
    const urls = Array.from({ length: 10 }, () => `${origin}/board.webp`);
    await Promise.all(urls.map((url) => cache.read({ url })));
    await cache.read({ url: `${origin}/gone.webp` });
    await cache.read({ url: `${origin}/gone.webp` });
    assert.deepEqual(asked, ['/board.webp', '/gone.webp', '/gone.webp', '/gone.webp']);
  });

  it('is settled only once every picture the page asked for was answered', async () => {
    const { cdp, sent, listeners } = pageWith();
    let give;
    const cache = { read: () => new Promise((done) => (give = done)) };
    const { settled } = await servePictures({ cdp, cache });
    listeners.get('Fetch.requestPaused')({ requestId: 'one', request: { url: 'a.webp' } });
    let isSettled = false;
    const waiting = settled().then(() => (isSettled = true));
    await new Promise((done) => setImmediate(done));
    assert.equal(isSettled, false);
    give({ status: 200, type: 'image/webp', body: 'AA==' });
    await waiting;
    assert.equal(sent.at(-1).method, 'Fetch.fulfillRequest');
    assert.equal(sent.at(-1).params.responseCode, 200);
  });
});
