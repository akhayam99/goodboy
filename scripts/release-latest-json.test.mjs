import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { mergeWindowsUpdate } from './release-latest-json.mjs';

const signatureOf = (text) =>
  Buffer.from(`untrusted comment: signature\n${text}\n`).toString('base64');

const DOWNLOADS = 'https://github.com/acme/ledger-core/releases/download/v0.53.0';
const MAC = { signature: signatureOf('mac'), url: `${DOWNLOADS}/ledger-core.app.tar.gz` };
const WINDOWS = { signature: signatureOf('windows'), url: `${DOWNLOADS}/ledger-core-setup.exe` };
const WINDOWS_KEYS = ['windows-x86_64', 'windows-x86_64-nsis'];

const manifestOf = ({ platforms = { 'darwin-universal': MAC, 'darwin-aarch64': MAC } } = {}) => ({
  version: '0.53.0',
  notes: 'Harborline notes',
  pub_date: '2026-12-07T07:50:05.110Z',
  platforms,
});

const merge = ({ manifest = manifestOf(), ...changed } = {}) =>
  mergeWindowsUpdate({ manifest, ...WINDOWS, version: '0.53.0', ...changed });

describe('mergeWindowsUpdate', () => {
  it('adds both windows keys and changes nothing else', () => {
    const manifest = manifestOf();
    const before = structuredClone(manifest);
    const merged = merge({ manifest, signature: `${WINDOWS.signature}\n` });
    const { platforms, ...rest } = merged;
    const { platforms: platformsBefore, ...restBefore } = before;
    assert.deepEqual(rest, restBefore);
    assert.deepEqual(platforms, {
      ...platformsBefore,
      ...Object.fromEntries(WINDOWS_KEYS.map((key) => [key, WINDOWS])),
    });
    assert.deepEqual(manifest, before);
  });

  it('takes the place of its own entry on a second run', () => {
    const first = merge({ signature: signatureOf('older') });
    assert.deepEqual(merge({ manifest: first }), merge());
  });

  it('refuses a list that lost its mac entries, or names no platforms', () => {
    const only = manifestOf({ platforms: { 'windows-x86_64': WINDOWS } });
    assert.throws(() => merge({ manifest: manifestOf({ platforms: {} }) }), /lost its Mac/);
    assert.throws(() => merge({ manifest: only }), /lost its Mac/);
    assert.throws(() => merge({ manifest: { version: '0.53.0' } }), /no platforms/);
    assert.throws(() => merge({ manifest: null }), /no platforms/);
  });

  it('refuses a list of another version', () => {
    assert.throws(() => merge({ version: '0.52.0' }), /for 0\.53\.0, not for 0\.52\.0/);
  });

  it('refuses an entry that is not whole, because one breaks the check for everyone', () => {
    const notWhole = /windows-x86_64 is not whole/;
    assert.throws(() => merge({ signature: ' \n' }), notWhole);
    assert.throws(() => merge({ signature: 'not a signature' }), notWhole);
    assert.throws(() => merge({ signature: 'bGVkZ2VyLWNvcmU=' }), notWhole);
    assert.throws(() => merge({ url: 'http://northwind.test/a.exe' }), notWhole);
    assert.throws(() => merge({ url: 'https://' }), notWhole);
    const broken = manifestOf({ platforms: { 'darwin-universal': { ...MAC, url: '' } } });
    assert.throws(() => merge({ manifest: broken }), /darwin-universal is not whole/);
  });
});
