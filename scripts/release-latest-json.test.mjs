import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { mergeWindowsUpdate } from './release-latest-json.mjs';

const DARWIN = {
  signature: 'darwin-signature',
  url: 'https://api.github.com/repos/acme/ledger-core/releases/assets/1',
};

const manifestOf = ({ platforms }) => ({
  version: '0.53.0',
  notes: 'Harborline notes',
  pub_date: '2026-12-07T07:50:05.110Z',
  platforms,
});

const WINDOWS_URL = 'https://api.github.com/repos/acme/ledger-core/releases/assets/2';

describe('mergeWindowsUpdate', () => {
  it('adds both windows keys and keeps every darwin entry and the notes', () => {
    const manifest = manifestOf({
      platforms: { 'darwin-universal': DARWIN, 'darwin-aarch64': DARWIN },
    });
    const merged = mergeWindowsUpdate({
      manifest,
      signature: 'windows-signature\n',
      url: WINDOWS_URL,
      version: '0.53.0',
    });
    assert.deepEqual(merged.platforms['darwin-universal'], DARWIN);
    assert.deepEqual(merged.platforms['darwin-aarch64'], DARWIN);
    assert.deepEqual(merged.platforms['windows-x86_64'], {
      signature: 'windows-signature',
      url: WINDOWS_URL,
    });
    assert.deepEqual(merged.platforms['windows-x86_64-nsis'], merged.platforms['windows-x86_64']);
    assert.equal(merged.notes, manifest.notes);
    assert.equal(merged.pub_date, manifest.pub_date);
    assert.equal(Object.keys(manifest.platforms).length, 2);
  });

  it('replaces an older windows entry on a rerun', () => {
    const manifest = manifestOf({
      platforms: {
        'darwin-universal': DARWIN,
        'windows-x86_64': { signature: 'old', url: WINDOWS_URL },
      },
    });
    const merged = mergeWindowsUpdate({ manifest, signature: 'new', url: WINDOWS_URL });
    assert.equal(merged.platforms['windows-x86_64'].signature, 'new');
  });

  it('refuses a manifest that lost its darwin entries', () => {
    assert.throws(
      () =>
        mergeWindowsUpdate({
          manifest: manifestOf({ platforms: {} }),
          signature: 'sig',
          url: WINDOWS_URL,
        }),
      /manifest_without_darwin/,
    );
  });

  it('refuses a manifest of another version', () => {
    assert.throws(
      () =>
        mergeWindowsUpdate({
          manifest: manifestOf({ platforms: { 'darwin-universal': DARWIN } }),
          signature: 'sig',
          url: WINDOWS_URL,
          version: '0.52.0',
        }),
      /manifest_version_mismatch/,
    );
  });

  it('refuses an empty signature and a plain http url', () => {
    const manifest = manifestOf({ platforms: { 'darwin-universal': DARWIN } });
    assert.throws(
      () => mergeWindowsUpdate({ manifest, signature: ' \n', url: WINDOWS_URL }),
      /empty_signature/,
    );
    assert.throws(
      () => mergeWindowsUpdate({ manifest, signature: 'sig', url: 'http://northwind.test/a.exe' }),
      /url_not_https/,
    );
  });
});
