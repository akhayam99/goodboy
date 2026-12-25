import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const headersOf = ({ file }) => {
  const config = JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));
  return config.headers.find(({ source }) => source === '/(.*)')?.headers;
};

test('the site sends the same security headers as the demo on every path', () => {
  const site = headersOf({ file: '../vercel.json' });
  assert.ok(site?.some(({ key }) => key === 'Content-Security-Policy'));
  assert.deepEqual(site, headersOf({ file: '../../apps/desktop/vercel.json' }));
});
