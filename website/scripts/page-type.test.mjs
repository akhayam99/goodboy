import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { dataLayerEntry } from '../src/lib/dataLayerEntry.ts';
import { heroPreloadScript } from '../src/prerender/heroPreloadScript.ts';
import { pageType } from '../src/prerender/pageType.ts';
import { pageTypeScript } from '../src/prerender/pageTypeScript.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const SPEC = JSON.parse(readFileSync(join(HERE, '..', 'src', 'lib', 'trackEvents.json'), 'utf8'));

const EXPECTED = {
  home: 'home',
  features: 'features',
  guide: 'guide',
  'docs-index': 'docs_index',
  doc: 'doc',
  'changelog-index': 'changelog_index',
  release: 'release',
  legal: 'legal',
  'not-found': 'not_found',
};

const SOURCES = {
  dark: { href: '/hero/d-1.webp', srcset: '/hero/d-1.webp 1w, /hero/d-2.webp 2w' },
  light: { href: '/hero/l-1.webp', srcset: '/hero/l-1.webp 1w, /hero/l-2.webp 2w' },
};
const SIZES = '100vw';

const OPEN = '<script>';
const CLOSE = '</script>';

const scriptBody = ({ html }) => html.slice(OPEN.length, html.length - CLOSE.length);

describe('page_type', () => {
  it('maps every page kind to strict snake_case', () => {
    Object.entries(EXPECTED).forEach(([kind, value]) => {
      assert.equal(pageType({ kind }), value);
      assert.match(value, /^[a-z]+(_[a-z]+)*$/);
    });
  });

  it('pushes the value to the local data layer without loading anything', () => {
    const window = { dataLayer: [] };
    const html = pageTypeScript({ value: pageType({ kind: 'docs-index' }) });
    vm.runInNewContext(scriptBody({ html }), { window });
    assert.deepEqual(JSON.parse(JSON.stringify(window.dataLayer)), [{ page_type: 'docs_index' }]);
  });

  it('creates the data layer when it does not exist yet', () => {
    const window = {};
    vm.runInNewContext(scriptBody({ html: pageTypeScript({ value: pageType({ kind: 'doc' }) }) }), {
      window,
    });
    assert.deepEqual(JSON.parse(JSON.stringify(window.dataLayer)), [{ page_type: 'doc' }]);
  });

  it('is not a tracked parameter, so a click entry never clears it', () => {
    const names = Object.values(SPEC).flatMap((rules) => Object.keys(rules));
    assert.ok(!names.includes('page_type'));
    const entry = dataLayerEntry({
      tracked: { event: 'star_click', params: { cta_location: 'nav' } },
      spec: SPEC,
    });
    assert.ok(!('page_type' in entry));
  });
});

const bootHero = ({ theme }) => {
  const appended = [];
  const document = {
    documentElement: { getAttribute: () => theme },
    createElement: () => {
      const attributes = new Map();
      return {
        setAttribute: (name, value) => attributes.set(name, value),
        attributes,
      };
    },
    head: { appendChild: (link) => appended.push(link) },
  };
  const html = heroPreloadScript({ sources: SOURCES, sizes: SIZES });
  vm.runInNewContext(scriptBody({ html }), { document });
  return appended;
};

describe('hero preload', () => {
  it('preloads the active theme only, with the srcset of its image', () => {
    ['dark', 'light'].forEach((theme) => {
      const [link, ...rest] = bootHero({ theme });
      assert.equal(rest.length, 0);
      assert.equal(link.rel, 'preload');
      assert.equal(link.as, 'image');
      assert.equal(link.href, SOURCES[theme].href);
      assert.equal(link.attributes.get('imagesrcset'), SOURCES[theme].srcset);
      assert.equal(link.attributes.get('imagesizes'), SIZES);
      assert.equal(link.attributes.get('fetchpriority'), 'high');
    });
  });

  it('preloads nothing when the theme is unknown', () => {
    assert.equal(bootHero({ theme: null }).length, 0);
  });
});
