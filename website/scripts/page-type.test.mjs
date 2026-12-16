import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { dataLayerEntry } from '../src/lib/dataLayerEntry.ts';
import { pageType } from '../src/prerender/pageType.ts';
import { pageTypeScript } from '../src/prerender/pageTypeScript.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const SPEC = JSON.parse(readFileSync(join(HERE, '..', 'src', 'lib', 'trackEvents.json'), 'utf8'));

const EXPECTED = {
  home: 'home',
  features: 'features',
  guide: 'guide',
  'guides-index': 'guides_index',
  'docs-index': 'docs_index',
  doc: 'doc',
  'changelog-index': 'changelog_index',
  release: 'release',
  legal: 'legal',
  'not-found': 'not_found',
};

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
