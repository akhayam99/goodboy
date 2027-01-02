import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, globSync, mkdirSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LONG_STEPS, STEP_NAMES, checkSteps } from './lib/check/checkSteps.mjs';
import { contentKeyOf } from './lib/check/contentKeyOf.mjs';
import { gitOut } from './lib/check/gitOut.mjs';
import { indexWithNewFiles } from './lib/check/indexWithNewFiles.mjs';
import { isWrittenSince } from './lib/check/isWrittenSince.mjs';
import { runStep } from './lib/check/runStep.mjs';
import { verdictStore } from './lib/check/verdictStore.mjs';
import { changedPathsOf } from './lib/changedPathsOf.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const LOG_DIR = '.gate-logs/check';
const MOST_NAMES = 20;
const LAST_LINES = 15;
const READ_TRACKED_FILES = ['baselines', 'docs'];
const USAGE = `pnpm check [step...] [path...] [--base <ref>] [--fresh] [--whole]
  no step: every step that your change needs, near tests included
  steps:   ${STEP_NAMES.join(' ')}
  path:    a test, a source file or a folder; alone it runs its tests
  --fresh: run again even when this content has an answer
  --whole: run every test when the change reaches every test, like pnpm gate:quick`;

const pathOf = ({ root, from, text }) => {
  const bases = [from, root, join(root, 'apps', 'desktop')];
  const full = bases.map((base) => resolve(base, text)).find((path) => existsSync(path));
  if (full === undefined || relative(root, full).startsWith('..')) {
    throw new Error(
      `no file or folder "${text}". Write it from the repo root, like apps/desktop/src/shared/utils\n${USAGE}`,
    );
  }
  return relative(root, full).split(sep).join('/');
};

export const readArgs = ({ args, root, from, env }) => {
  const asked = {
    ...{ names: [], paths: [], base: env.GATE_BASE ?? 'origin/main' },
    ...{ isFresh: false, isWhole: false },
  };
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--') {
      continue;
    }
    if (arg === '--fresh') {
      asked.isFresh = true;
      continue;
    }
    if (arg === '--whole') {
      asked.isWhole = true;
      continue;
    }
    if (arg === '--base' && args[index + 1] !== undefined) {
      index += 1;
      asked.base = args[index];
      continue;
    }
    if (arg.startsWith('-')) {
      throw new Error(`${arg} is not an option\n${USAGE}`);
    }
    if (STEP_NAMES.includes(arg)) {
      asked.names.push(arg);
      continue;
    }
    asked.paths.push(pathOf({ root, from, text: arg }));
  }
  const isPathAlone = asked.names.length === 0 && asked.paths.length > 0;
  return isPathAlone ? { ...asked, names: ['tests'] } : asked;
};

const mergeBaseOf = ({ root, ref }) => {
  try {
    return gitOut({ root, args: ['merge-base', ref, 'HEAD'] });
  } catch {
    throw new Error(`base ref ${ref} not found: run git fetch origin main`);
  }
};

const commitOf = ({ root, ref }) => {
  try {
    return gitOut({ root, args: ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`] });
  } catch {
    return '';
  }
};

const filesUnder = ({ root, paths }) =>
  gitOut({ root, args: ['ls-files', '-co', '--exclude-standard', '--', ...paths] }).split('\n');

const packageDirsOf = ({ root }) =>
  Object.fromEntries(
    globSync('{apps,packages}/*/package.json', { cwd: root }).map((path) => [
      JSON.parse(readFileSync(join(root, path), 'utf8')).name,
      dirname(path),
    ]),
  );

export const reportLines = ({ name, verdict, logPath, isKept }) => {
  const when = isKept ? `same content as ${verdict.at}` : `${verdict.seconds}s`;
  const note = verdict.note === '' ? '' : ` (${verdict.note})`;
  const head = `${name.padEnd(10)}${verdict.isRed ? 'RED' : 'ok '}  ${when}${note}`;
  if (!verdict.isRed) {
    return [head];
  }
  const shown = verdict.names.slice(0, MOST_NAMES).map((line) => `  - ${line.slice(0, 300)}`);
  const more = verdict.names.length - shown.length;
  return [
    `${head}  ${relative(ROOT, logPath)}`,
    ...shown,
    ...(more > 0 ? [`  and ${more} more in the log`] : []),
  ];
};

const lastLinesOf = ({ logPath }) =>
  readFileSync(logPath, 'utf8')
    .trimEnd()
    .split('\n')
    .slice(-LAST_LINES)
    .map((line) => `  ${line.slice(0, 300)}`);

const waitTurn = ({ queue, args }) => {
  const [command, ...rest] = queue.split(' ');
  const { status } = spawnSync(
    command,
    [...rest, process.execPath, fileURLToPath(import.meta.url), ...args],
    { stdio: 'inherit', env: { ...process.env, GOODBOY_CHECK_QUEUE: '' } },
  );
  return status ?? 1;
};

const cargoFolderOf = ({ root }) =>
  process.env.CARGO_TARGET_DIR ??
  join(
    dirname(gitOut({ root, args: ['rev-parse', '--path-format=absolute', '--git-common-dir'] })),
    'apps/desktop/src-tauri/target',
  );

const stubFrontend = ({ root }) => {
  const page = join(root, 'apps/desktop/dist/index.html');
  if (existsSync(page)) {
    return;
  }
  mkdirSync(dirname(page), { recursive: true });
  writeFileSync(page, '<!doctype html>\n');
};

const main = ({ args }) => {
  const startedAt = Date.now();
  const asked = readArgs({
    args,
    root: ROOT,
    from: process.env.INIT_CWD ?? process.cwd(),
    env: process.env,
  });
  const base = mergeBaseOf({ root: ROOT, ref: asked.base });
  const head = gitOut({ root: ROOT, args: ['rev-parse', 'HEAD'] });
  const content = contentKeyOf({ root: ROOT });
  const changed = changedPathsOf({ root: ROOT, base });
  const mainCommit = commitOf({ root: ROOT, ref: 'refs/remotes/origin/main' });
  const store = verdictStore({ root: ROOT });
  const steps = checkSteps({
    names: asked.names,
    root: ROOT,
    base,
    tip: commitOf({ root: ROOT, ref: asked.base }),
    head,
    changed,
    isWhole: asked.isWhole,
    files: asked.paths.length > 0 ? filesUnder({ root: ROOT, paths: asked.paths }) : changed,
    paths: asked.paths,
    workers: process.env.GATE_WORKERS ?? '2',
  }).filter(({ runs }) => runs.length > 0);
  if (steps.length === 0) {
    console.log('check ok: nothing to check');
    return 0;
  }
  mkdirSync(join(ROOT, LOG_DIR), { recursive: true });
  const planned = steps.map((step) => {
    const logPath = join(ROOT, LOG_DIR, `${step.name}.log`);
    const key = createHash('sha256')
      .update(JSON.stringify([content, step.name, step.runs]))
      .update(step.name === 'tests' ? mainCommit : '')
      .digest('hex');
    return { step, logPath, key, kept: asked.isFresh ? null : store.read({ key, logPath }) };
  });
  const queue = process.env.GOODBOY_CHECK_QUEUE ?? '';
  const isLong = planned.some(({ step, kept }) => kept === null && LONG_STEPS.includes(step.name));
  if (queue !== '' && isLong) {
    console.log('check waits for its turn, one call is enough');
    return waitTurn({ queue, args });
  }
  const packageDirs = packageDirsOf({ root: ROOT });
  const ownIndex = join(ROOT, LOG_DIR, `index-${process.pid}`);
  process.on('exit', () => rmSync(ownIndex, { force: true }));
  const envOf = ({ step }) =>
    READ_TRACKED_FILES.includes(step.name)
      ? { GIT_INDEX_FILE: indexWithNewFiles({ root: ROOT, path: ownIndex }) }
      : { CARGO_TARGET_DIR: cargoFolderOf({ root: ROOT }) };
  const isSameContent = () =>
    !isWrittenSince({ root: ROOT, time: startedAt }) && contentKeyOf({ root: ROOT }) === content;
  const red = planned.filter(({ step, logPath, key, kept }) => {
    if (kept === null && step.name === 'rust') {
      stubFrontend({ root: ROOT });
    }
    const verdict =
      kept ?? runStep({ step, root: ROOT, logPath, packageDirs, env: envOf({ step }) });
    if (kept === null && verdict.isRed) {
      store.forget({ key });
    }
    if (kept === null && verdict.canKeep && isSameContent()) {
      store.write({ key, logPath, verdict });
    }
    console.log(
      reportLines({ name: step.name, verdict, logPath, isKept: kept !== null }).join('\n'),
    );
    if (verdict.isRed && verdict.names.length === 0) {
      console.log(lastLinesOf({ logPath }).join('\n'));
    }
    return verdict.isRed;
  });
  const green = planned.length - red.length;
  const isStale = !isSameContent();
  if (isStale && red.length === 0) {
    console.log('check not sure: files changed while it ran, run it again');
    return 1;
  }
  if (red.length === 0) {
    console.log(`check ok: ${green} green`);
    return 0;
  }
  console.log(`check failed: ${red.map(({ step }) => step.name).join(', ')} red, ${green} green`);
  return 1;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = main({ args: process.argv.slice(2) });
  } catch (error) {
    console.error(`check failed: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
