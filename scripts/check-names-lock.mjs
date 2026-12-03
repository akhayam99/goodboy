import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseExceptions } from './check-baselines.mjs';

const REPO_ROOT = join(fileURLToPath(import.meta.url), '..', '..');
const DEFAULT_BASE = 'origin/main';
const EXCEPTIONS_FILE = 'baseline-exceptions.json';
const REGRESSIONS = 'apps/desktop/src/__tests__/regressions';

export const LOCK_PATH = `${REGRESSIONS}/names-freeze.lock.json`;
export const EXCEPTION_RULE = 'names-freeze';

const NAMES_PATH = 'apps/desktop/src/shared/utils/names.ts';
const RETIRED_SHARED_PATH = `${REGRESSIONS}/retiredNames.ts`;
const RETIRED_FOLDER = `${REGRESSIONS}/retired/`;
const RECIPE_PATHS = [`${REGRESSIONS}/measuredNamesLock.ts`, `${REGRESSIONS}/formerBlockOf.ts`];

const isRecipe = ({ path }) => RECIPE_PATHS.includes(path);

const SOURCES = {
  names: ({ path }) => path === NAMES_PATH || isRecipe({ path }),
  former: ({ path }) => path === NAMES_PATH || isRecipe({ path }),
  retired: ({ path }) =>
    path === RETIRED_SHARED_PATH || path.startsWith(RETIRED_FOLDER) || isRecipe({ path }),
};

const RECIPE_LABEL = `the hash recipe (${RECIPE_PATHS.join(', ')})`;

const SOURCE_LABELS = {
  names: `${NAMES_PATH} or ${RECIPE_LABEL}`,
  former: `${NAMES_PATH} or ${RECIPE_LABEL}`,
  retired: `${RETIRED_SHARED_PATH}, a file under ${RETIRED_FOLDER} or ${RECIPE_LABEL}`,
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

const sameException = ({ left, right }) =>
  left.rule === right.rule &&
  left.file === right.file &&
  left.count === right.count &&
  left.reason === right.reason &&
  left.release === right.release;

const hasFreshException = ({ exceptions, baseExceptions, moved }) =>
  exceptions.some(
    (exception) =>
      exception.rule === EXCEPTION_RULE &&
      exception.file === LOCK_PATH &&
      exception.count >= moved &&
      exception.reason.trim() !== '' &&
      exception.release.trim() !== '' &&
      !baseExceptions.some((known) => sameException({ left: known, right: exception })),
  );

export const findLockProblems = ({
  baseText,
  headText,
  changedPaths,
  exceptions = [],
  baseExceptions = [],
}) => {
  if (baseText === null) {
    return [];
  }
  if (headText === null) {
    return [`${LOCK_PATH} was deleted: the names freeze lock stays`];
  }
  const base = parseLock({ text: baseText });
  const head = parseLock({ text: headText });
  const movedKeys = Object.keys(SOURCES).filter((key) => base[key] !== head[key]);
  if (movedKeys.length === 0) {
    return [];
  }
  const sourceLines = movedKeys
    .filter((key) => !changedPaths.some((path) => SOURCES[key]({ path })))
    .map(
      (key) =>
        `${LOCK_PATH}: the ${key} hash changed but ${SOURCE_LABELS[key]} did not change in this diff`,
    );
  const exceptionLines = hasFreshException({
    exceptions,
    baseExceptions,
    moved: movedKeys.length,
  })
    ? []
    : [
        `${LOCK_PATH}: ${movedKeys.join(', ')} moved with no new "${EXCEPTION_RULE}" entry in ${EXCEPTIONS_FILE} (rule, file ${LOCK_PATH}, count of at least ${movedKeys.length}, reason, release): only the owner adds one`,
      ];
  return [...sourceLines, ...exceptionLines];
};

const git = ({ args, root = REPO_ROOT }) =>
  execFileSync('git', args, {
    cwd: root,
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

export const readAtBase = ({ from, path, root }) => {
  const listed = git({ args: ['ls-tree', '--name-only', from, '--', path], root });
  if (listed.trim() === '') {
    return null;
  }
  return git({ args: ['show', `${from}:${path}`], root });
};

const readTree = ({ path }) => {
  const full = join(REPO_ROOT, path);
  return existsSync(full) ? readFileSync(full, 'utf8') : null;
};

const exceptionsOf = ({ text }) => (text === null ? [] : parseExceptions({ text }));

export const changedPathsOf = ({ from, root }) => {
  const tracked = git({ args: ['diff', '--name-only', '-z', from], root });
  const untracked = git({ args: ['ls-files', '--others', '--exclude-standard', '-z'], root });
  return `${tracked}\0${untracked}`.split('\0').filter((path) => path !== '');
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
  return findLockProblems({
    baseText: readAtBase({ from, path: LOCK_PATH }),
    headText: readTree({ path: LOCK_PATH }),
    changedPaths: changedPathsOf({ from }),
    exceptions: exceptionsOf({ text: readTree({ path: EXCEPTIONS_FILE }) }),
    baseExceptions: exceptionsOf({ text: readAtBase({ from, path: EXCEPTIONS_FILE }) }),
  });
};

const isMain = process.argv[1] === fileURLToPath(import.meta.url);

if (isMain) {
  try {
    const lines = run({ args: process.argv.slice(2) });
    if (lines.length === 0) {
      console.log('names lock ok');
    } else {
      console.error(`names lock failed: ${lines.length} problem(s) with the lock`);
      console.error(lines.join('\n'));
      console.error(
        `\nThe lock moves only with a real change to the names or the retired names in the same diff, and with a new "${EXCEPTION_RULE}" entry the owner adds to ${EXCEPTIONS_FILE}. Never edit it by hand. docs/ratchets.md explains.`,
      );
      process.exitCode = 1;
    }
  } catch (error) {
    console.error(`names lock failed: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
