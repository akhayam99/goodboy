import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OWN_VERSION = /^(name = "goodboy-desktop"\r?\n)version = "[^"]*"\r?\n/m;

export const withoutOwnVersion = ({ lock }) => {
  if (!OWN_VERSION.test(lock)) {
    throw new Error('Cargo.lock names no goodboy-desktop, the cache key would not be ours');
  }
  return lock.replace(OWN_VERSION, '$1');
};

export const cargoHashOf = ({ lock, toolchain }) =>
  createHash('sha256')
    .update(withoutOwnVersion({ lock }))
    .update('\0')
    .update(toolchain)
    .digest('hex');

export const channelOf = ({ toolchain }) => {
  const channel = /^channel *= *"([^"]+)"$/m.exec(toolchain)?.[1];
  if (channel === undefined) {
    throw new Error('rust-toolchain.toml names no channel');
  }
  return channel;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const toolchain = readFileSync(join(ROOT, 'rust-toolchain.toml'), 'utf8');
  const lock = readFileSync(join(ROOT, 'apps/desktop/src-tauri/Cargo.lock'), 'utf8');
  console.log(`hash=${cargoHashOf({ lock, toolchain })}`);
  console.log(`channel=${channelOf({ toolchain })}`);
}
