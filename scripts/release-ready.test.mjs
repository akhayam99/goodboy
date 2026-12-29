import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { faultOf } from './release-ready.mjs';

const DOWNLOADS = 'https://github.com/acme/ledger-core/releases/download/v0.53.0';
const NAMES = [
  'ledger-core_0.53.0_universal.dmg',
  'ledger-core_0.53.0_universal.app.tar.gz',
  'ledger-core_0.53.0_universal.app.tar.gz.sig',
  'latest.json',
  'ledger-core_0.53.0_amd64.AppImage',
  'ledger-core_0.53.0_amd64.deb',
  'ledger-core-0.53.0-1.x86_64.rpm',
];
const MAC = { signature: 'c2ln', url: `${DOWNLOADS}/ledger-core_0.53.0_universal.app.tar.gz` };
const WINDOWS = { signature: 'c2ln', url: `${DOWNLOADS}/ledger-core_0.53.0_x64-setup.exe` };

const faultWith = ({
  names = NAMES,
  version = '0.53.0',
  platforms = { 'darwin-universal': MAC },
} = {}) => faultOf({ names, list: JSON.stringify({ version, platforms }), version: '0.53.0' });

describe('a draft that can be published', () => {
  it('has the seven files and a list that names files of this draft', () => {
    assert.equal(faultWith(), null);
    assert.equal(
      faultWith({
        names: [...NAMES, 'ledger-core_0.53.0_x64-setup.exe'],
        platforms: { 'darwin-universal': MAC, 'windows-x86_64': WINDOWS },
      }),
      null,
    );
  });

  it('is refused for each file that is missing, the update list first of all', () => {
    for (const missing of NAMES) {
      const names = NAMES.filter((name) => name !== missing);
      assert.match(
        faultOf({ names, list: null, version: '0.53.0' }) ?? '',
        /has no asset/,
        missing,
      );
    }
  });

  it('is refused when its list is of another version, has no mac or names a lost file', () => {
    assert.match(faultWith({ version: '0.52.0' }) ?? '', /is for 0\.52\.0/);
    assert.match(faultWith({ platforms: {} }) ?? '', /no Mac entry/);
    assert.match(
      faultWith({ platforms: { 'darwin-universal': MAC, 'windows-x86_64': WINDOWS } }) ?? '',
      /a file for windows-x86_64/,
    );
  });
});
