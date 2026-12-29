import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { assertIntegrity, tauriCliPackagesOf } from './fetch-tauri-cli.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const lock = readFileSync(join(root, 'pnpm-lock.yaml'), 'utf8');

const entryOf = ({ name, version }) =>
  `  '${name}@${version}':\n    resolution: {integrity: sha512-AAAA==}\n`;

describe('the Tauri CLI of the signing job', () => {
  it('comes from the lock file, for the runner that signs', () => {
    const packages = tauriCliPackagesOf({ lock, platform: 'darwin', arch: 'arm64' });
    assert.deepEqual(
      packages.map(({ name }) => name),
      ['@tauri-apps/cli', '@tauri-apps/cli-darwin-arm64'],
    );
    for (const { name, version, integrity, url } of packages) {
      assert.match(integrity, /^sha512-[\w+/]{86}==$/);
      assert.equal(
        url,
        `https://registry.npmjs.org/${name}/-/${name.split('/')[1]}-${version}.tgz`,
      );
    }
  });

  it('finds the binary of each runner that signs or builds', () => {
    const binaryOf = ({ platform, arch }) => tauriCliPackagesOf({ lock, platform, arch })[1].name;
    assert.equal(binaryOf({ platform: 'linux', arch: 'x64' }), '@tauri-apps/cli-linux-x64-gnu');
    assert.equal(binaryOf({ platform: 'win32', arch: 'x64' }), '@tauri-apps/cli-win32-x64-msvc');
  });

  it('reads the compact form pnpm writes too', () => {
    const compact = [
      entryOf({ name: '@tauri-apps/cli', version: '2.0.0' }),
      entryOf({ name: '@tauri-apps/cli-darwin-arm64', version: '2.0.0' }),
    ].join('\n');
    const [cli] = tauriCliPackagesOf({ lock: compact, platform: 'darwin', arch: 'arm64' });
    assert.equal(cli.integrity, 'sha512-AAAA==');
  });

  it('stops when a package is missing, doubled or at another version', () => {
    const cli = entryOf({ name: '@tauri-apps/cli', version: '2.0.0' });
    const binary = entryOf({ name: '@tauri-apps/cli-darwin-arm64', version: '2.0.1' });
    const read = (text) => () =>
      tauriCliPackagesOf({ lock: text, platform: 'darwin', arch: 'arm64' });
    assert.throws(read(cli), /found 0/);
    assert.throws(read(`${cli}\n${cli}\n${binary}`), /found 2/);
    assert.throws(read(`${cli}\n${binary}`), /different versions/);
  });

  it('refuses bytes that do not match the locked hash', () => {
    const bytes = Buffer.from('ledger-core');
    const integrity = `sha512-${createHash('sha512').update(bytes).digest('base64')}`;
    assert.doesNotThrow(() => assertIntegrity({ name: 'cli', bytes, integrity }));
    assert.throws(
      () => assertIntegrity({ name: 'cli', bytes: Buffer.from('changed'), integrity }),
      /does not match the hash/,
    );
  });
});
