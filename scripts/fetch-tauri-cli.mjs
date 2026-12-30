import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const LOCK_PATH = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'pnpm-lock.yaml');
const REGISTRY = 'https://registry.npmjs.org';
const ENDS = new Map([
  ['linux', '-gnu'],
  ['win32', '-msvc'],
]);

const lockedPackageOf = ({ lock, name }) => {
  const pattern = new RegExp(
    `^ {2}'${name}@(\\d+\\.\\d+\\.\\d+)':\\n {4}resolution:\\s*\\{\\s*integrity: (sha512-[\\w+/=]+)`,
    'gm',
  );
  const found = [...lock.matchAll(pattern)];
  if (found.length !== 1) {
    throw new Error(`expected one locked version of ${name}, found ${found.length}`);
  }
  const [, version, integrity] = found[0];
  const file = `${name.split('/')[1]}-${version}.tgz`;
  return { name, version, integrity, url: `${REGISTRY}/${name}/-/${file}` };
};

export const tauriCliPackagesOf = ({ lock, platform, arch }) => {
  const binary = `@tauri-apps/cli-${platform}-${arch}${ENDS.get(platform) ?? ''}`;
  const packages = ['@tauri-apps/cli', binary].map((name) => lockedPackageOf({ lock, name }));
  if (packages[0].version !== packages[1].version) {
    throw new Error('the Tauri CLI and its binary are locked at different versions');
  }
  return packages;
};

export const assertIntegrity = ({ name, bytes, integrity }) => {
  const actual = `sha512-${createHash('sha512').update(bytes).digest('base64')}`;
  if (actual !== integrity) {
    throw new Error(`${name} does not match the hash in pnpm-lock.yaml`);
  }
};

const download = async ({ name, integrity, url }) => {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${url} answered ${response.status}`);
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  assertIntegrity({ name, bytes, integrity });
  return bytes;
};

const main = async () => {
  const folder = process.argv[2];
  if (folder === undefined) {
    throw new Error('usage: fetch-tauri-cli.mjs <folder>');
  }
  const lock = readFileSync(LOCK_PATH, 'utf8');
  const packages = tauriCliPackagesOf({ lock, platform: process.platform, arch: process.arch });
  for (const entry of packages) {
    const bytes = await download(entry);
    const target = join(folder, 'node_modules', entry.name);
    const archive = `${target}.tgz`;
    mkdirSync(target, { recursive: true });
    writeFileSync(archive, bytes);
    execFileSync('tar', ['-xzf', archive, '--strip-components=1', '-C', target]);
    console.log(`${entry.name} ${entry.version} matches the lock file`);
  }
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  await main();
}
