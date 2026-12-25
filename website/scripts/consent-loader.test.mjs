import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { tagsOf } from './lib/seoHtml.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const TEMPLATES = ['index.html', 'features.html', 'content.html'];
const HEAD = 'head.html';

const loaderOf = ({ file }) =>
  tagsOf({ html: readFileSync(join(HERE, '..', file), 'utf8') }).find(
    (tag) => tag.name === 'script' && (tag.body ?? '').includes('GTM_ID'),
  ).body;

const PHONE =
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36';

const storage = () => {
  const entries = new Map();
  return {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
    removeItem: (key) => entries.delete(key),
  };
};

const boot = ({
  file,
  search = '',
  userAgent = PHONE,
  isWebdriver = false,
  localStorage = storage(),
}) => {
  const inserted = [];
  const timers = [];
  const reloads = [];
  const window = {
    dataLayer: [],
    requestIdleCallback: (callback) => timers.push(callback),
    setTimeout: (callback) => timers.push(callback),
    location: { search, reload: () => reloads.push('reload') },
    navigator: { userAgent, webdriver: isWebdriver },
    localStorage,
    URLSearchParams,
  };
  window.gtag = function () {
    window.dataLayer.push(arguments);
  };
  window.goodboyConsent = { isMeasurementGranted: false, onPreference: () => {} };
  const document = {
    getElementsByTagName: () => [
      { parentNode: { insertBefore: (script) => inserted.push(script.src) } },
    ],
    createElement: () => ({}),
  };
  vm.runInNewContext(loaderOf({ file }), { window, document });
  const flush = () => timers.splice(0).forEach((callback) => callback());
  return { window, inserted, reloads, flush };
};

const accepted = { isMeasurementGranted: true };
const refused = { isMeasurementGranted: false };

describe('templates', () => {
  it('all load the one shared head', () => {
    TEMPLATES.forEach((file) => {
      assert.ok(readFileSync(join(HERE, '..', file), 'utf8').includes('<!--shared-head-->'), file);
    });
  });
});

[HEAD].forEach((file) => {
  describe(`consent loader in ${file}`, () => {
    it('installs the handler, so a preference given at once is not lost', () => {
      const { window, inserted, flush } = boot({ file });
      window.goodboyConsent.onPreference(accepted);
      flush();
      assert.equal(inserted.length, 1);
      assert.match(inserted[0], /googletagmanager\.com\/gtm\.js/);
    });

    it('loads nothing for a refusal or no preference, and does not reload', () => {
      const { window, inserted, reloads, flush } = boot({ file });
      window.goodboyConsent.onPreference(refused);
      window.goodboyConsent.onPreference(undefined);
      flush();
      assert.deepEqual([inserted.length, reloads.length], [0, 0]);
    });

    it('reloads once when a visitor withdraws after Tag Manager loaded', () => {
      const { window, inserted, reloads, flush } = boot({ file });
      window.goodboyConsent.onPreference(accepted);
      flush();
      window.goodboyConsent.onPreference(refused);
      flush();
      assert.equal(inserted.length, 1);
      assert.equal(reloads.length, 1);
    });

    it('reloads when the withdrawal comes while gtm.js is still downloading', () => {
      const { window, inserted, reloads, flush } = boot({ file });
      window.goodboyConsent.onPreference(accepted);
      flush();
      assert.equal(inserted.length, 1);
      window.goodboyConsent.onPreference(refused);
      assert.equal(reloads.length, 0);
      flush();
      assert.equal(reloads.length, 1);
    });

    it('does not load when the visitor withdraws before the idle callback runs', () => {
      const { window, inserted, reloads, flush } = boot({ file });
      window.goodboyConsent.onPreference(accepted);
      window.goodboyConsent.onPreference(refused);
      flush();
      assert.deepEqual([inserted.length, reloads.length], [0, 0]);
    });

    it('does not reload again on the page that follows a withdrawal', () => {
      const first = boot({ file });
      first.window.goodboyConsent.onPreference(accepted);
      first.flush();
      first.window.goodboyConsent.onPreference(refused);
      first.flush();
      const next = boot({ file });
      next.window.goodboyConsent.onPreference(refused);
      next.flush();
      assert.equal(next.reloads.length, 0);
    });
  });

  describe(`counted visits in ${file}`, () => {
    const isCounted = (params) => boot({ file, ...params }).window.goodboyConsent.isCounted;

    it('counts a person', () => {
      assert.equal(isCounted({}), true);
    });

    it('leaves out crawlers and automated browsers', () => {
      [
        'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) Chrome/158.0.8127.107 Mobile Safari/537.36 (compatible; GoogleOther)',
        'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) Chrome/158.0.8127.107 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
        'PromptingBot/1.0.0',
        'Mozilla/5.0 (X11; Linux x86_64) HeadlessChrome/159.0.8154.107 Safari/537.36',
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Claude/20.3155.1 Chrome/156.0.8078.159 Safari/537.36',
      ].forEach((userAgent) => assert.equal(isCounted({ userAgent }), false, userAgent));
      assert.equal(isCounted({ isWebdriver: true }), false);
    });

    it('counts a phone whose brand ends in bot', () => {
      const userAgent = 'Mozilla/5.0 (Linux; Android 11; CUBOT NOTE 20) Chrome/159.0.0.0 Mobile';
      assert.equal(isCounted({ userAgent }), true);
    });

    it('remembers ?count=off on the next page and forgets it with ?count=on', () => {
      const localStorage = storage();
      assert.equal(isCounted({ localStorage, search: '?count=off' }), false);
      assert.equal(isCounted({ localStorage }), false);
      assert.equal(isCounted({ localStorage, search: '?count=on' }), true);
      assert.equal(isCounted({ localStorage }), true);
    });

    it('still counts when the browser blocks storage', () => {
      const localStorage = {
        getItem: () => {
          throw new Error('blocked');
        },
      };
      assert.equal(isCounted({ localStorage }), true);
    });

    it('loads nothing from Google on a browser that is switched off', () => {
      const { window, inserted, flush } = boot({ file, search: '?count=off' });
      window.goodboyConsent.onPreference(accepted);
      flush();
      assert.equal(inserted.length, 0);
    });
  });
});
