import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  collectSources,
  describeOffense,
  offensesFor,
  readBaselines,
  readSource,
  REPO_ROOT,
} from './rules/forbiddenPatterns.mjs';

const DEFAULT_BASE = 'origin/main';

export const findOffenses = ({ files, baselines }) =>
  offensesFor({
    sources: files.flatMap(({ path, text }) => {
      const source = readSource({ path, text });
      return source === null ? [] : [source];
    }),
    baselines,
  }).map((offense) => describeOffense({ offense }));

const git = ({ root, args }) =>
  execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'ignore'],
  });

const splitNul = ({ output }) => output.split('\0').filter((entry) => entry !== '');

const stagedFiles = () =>
  splitNul({
    output: git({
      root: REPO_ROOT,
      args: ['diff', '--cached', '--name-only', '-z', '--diff-filter=ACMR'],
    }),
  }).map((path) => ({ path, text: git({ root: REPO_ROOT, args: ['show', `:${path}`] }) }));

const mergeBaseOf = ({ root, base }) => {
  try {
    return git({ root, args: ['merge-base', base, 'HEAD'] }).trim();
  } catch {
    return base;
  }
};

const isKnownRef = ({ root, ref }) => {
  try {
    git({ root, args: ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`] });
    return true;
  } catch {
    return false;
  }
};

export const changedFiles = ({ root, base }) => {
  if (!isKnownRef({ root, ref: base })) {
    throw new Error(`base ref ${base} not found: run git fetch origin main`);
  }
  const from = mergeBaseOf({ root, base });
  const changed = git({
    root,
    args: ['diff', '--name-only', '-z', '--no-renames', '--diff-filter=ACMR', from],
  });
  const untracked = git({ root, args: ['ls-files', '--others', '--exclude-standard', '-z'] });
  return [...new Set([changed, untracked].flatMap((output) => splitNul({ output })))].flatMap(
    (path) => {
      const full = join(root, path);
      return existsSync(full) ? [{ path, text: readFileSync(full, 'utf8') }] : [];
    },
  );
};

const baseFromArgs = ({ args }) => {
  const at = args.indexOf('--diff');
  const next = args[at + 1];
  return at >= 0 && next !== undefined && !next.startsWith('--') ? next : DEFAULT_BASE;
};

const KNOWN_FLAGS = ['--all', '--staged', '--diff'];

export const unknownArgs = ({ args }) =>
  args.filter((arg, index) => !KNOWN_FLAGS.includes(arg) && args[index - 1] !== '--diff');

export const run = ({ args }) => {
  const unknown = unknownArgs({ args });
  if (unknown.length > 0) {
    throw new Error(
      `${unknown.join(' ')} is not an option. Use --diff <base> (the default: every change since the base, committed or not), --staged or --all`,
    );
  }
  const baselines = readBaselines();
  if (args.includes('--all')) {
    const offenses = offensesFor({ sources: collectSources(), baselines });
    return offenses.map((offense) => describeOffense({ offense }));
  }
  const files = args.includes('--staged')
    ? stagedFiles()
    : changedFiles({ root: REPO_ROOT, base: baseFromArgs({ args }) });
  return findOffenses({ files, baselines });
};

const isMain = process.argv[1] === fileURLToPath(import.meta.url);

if (isMain) {
  try {
    const lines = run({ args: process.argv.slice(2) });
    if (lines.length === 0) {
      console.log('rules ok');
    } else {
      console.error(`rules failed: ${lines.length} new offense${lines.length === 1 ? '' : 's'}`);
      console.error(lines.join('\n'));
      process.exitCode = 1;
    }
  } catch (error) {
    console.error(`rules failed: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
