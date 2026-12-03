import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = join(fileURLToPath(import.meta.url), '..', '..');
const DEFAULT_BASE = 'origin/main';
const REGRESSIONS = 'apps/desktop/src/__tests__/regressions';

export const LOCK_PATH = `${REGRESSIONS}/names-freeze.lock.json`;

const NAMES_PATH = 'apps/desktop/src/shared/utils/names.ts';
const RETIRED_SHARED_PATH = `${REGRESSIONS}/retiredNames.ts`;
const RETIRED_FOLDER = `${REGRESSIONS}/retired/`;

const SOURCES = {
  names: ({ path }) => path === NAMES_PATH,
  former: ({ path }) => path === NAMES_PATH,
  retired: ({ path }) => path === RETIRED_SHARED_PATH || path.startsWith(RETIRED_FOLDER),
};

const SOURCE_LABELS = {
  names: NAMES_PATH,
  former: NAMES_PATH,
  retired: `${RETIRED_SHARED_PATH} or a file under ${RETIRED_FOLDER}`,
};

const parseLock = ({ text }) => {
  const parsed = JSON.parse(text);
  const isValid =
    typeof parsed === 'object' &&
    parsed !== null &&
    Object.keys(SOURCES).every((key) => typeof parsed[key] === 'string');
  if (!isValid) {
    throw new Error(`${LOCK_PATH} must hold a string hash for ${Object.keys(SOURCES).join(', ')}`);
  }
  return parsed;
};

export const findLockProblems = ({ baseText, headText, changedPaths }) => {
  if (baseText === null) {
    return [];
  }
  if (headText === null) {
    return [`${LOCK_PATH} was deleted: the names freeze lock stays`];
  }
  const base = parseLock({ text: baseText });
  const head = parseLock({ text: headText });
  return Object.keys(SOURCES)
    .filter((key) => base[key] !== head[key])
    .filter((key) => !changedPaths.some((path) => SOURCES[key]({ path })))
    .map(
      (key) =>
        `${LOCK_PATH}: the ${key} hash changed but ${SOURCE_LABELS[key]} did not change in this diff`,
    );
};

const git = ({ args }) =>
  execFileSync('git', args, {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'ignore'],
  });

const mergeBaseOf = ({ base }) => {
  try {
    return git({ args: ['merge-base', base, 'HEAD'] }).trim();
  } catch {
    return base;
  }
};

const readBase = ({ from }) => {
  try {
    return git({ args: ['show', `${from}:${LOCK_PATH}`] });
  } catch {
    return null;
  }
};

const readHead = () => {
  const full = join(REPO_ROOT, LOCK_PATH);
  return existsSync(full) ? readFileSync(full, 'utf8') : null;
};

const baseFromArgs = ({ args }) => {
  const at = args.indexOf('--base');
  return at >= 0 && args[at + 1] !== undefined ? args[at + 1] : DEFAULT_BASE;
};

export const run = ({ args }) => {
  const base = baseFromArgs({ args });
  try {
    git({ args: ['rev-parse', '--verify', '--quiet', `${base}^{commit}`] });
  } catch {
    throw new Error(`base ref ${base} not found: run git fetch origin main`);
  }
  const from = mergeBaseOf({ base });
  const changedPaths = git({ args: ['diff', '--name-only', '-z', from, 'HEAD'] })
    .split('\0')
    .filter((path) => path !== '');
  return findLockProblems({ baseText: readBase({ from }), headText: readHead(), changedPaths });
};

const isMain = process.argv[1] === fileURLToPath(import.meta.url);

if (isMain) {
  try {
    const lines = run({ args: process.argv.slice(2) });
    if (lines.length === 0) {
      console.log('names lock ok');
    } else {
      console.error(`names lock failed: ${lines.length} hash(es) moved with no matching change`);
      console.error(lines.join('\n'));
      console.error(
        '\nThe lock moves only with a real change to the names or the retired names, in the same diff. Never edit it by hand. docs/ratchets.md explains.',
      );
      process.exitCode = 1;
    }
  } catch (error) {
    console.error(`names lock failed: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
