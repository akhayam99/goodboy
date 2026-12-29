#!/usr/bin/env node
import { execFileSync, spawn } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const DESKTOP = join(dirname(fileURLToPath(import.meta.url)), '..', 'apps', 'desktop');
const FAKE_CLI = join(DESKTOP, 'src-tauri', 'tests', 'fixtures', 'fake-cli');
const FAKE_FILES = ['claude', 'common.sh', 'streams'];
const EXPECTED = JSON.parse(readFileSync(join(DESKTOP, 'smoke', 'expected.json'), 'utf8'));
const POLL_MS = 500;
const TIMEOUT_MS = 240_000;
const STOP_MS = 5_000;
const LOG_TAIL = 4_000;
const KEPT_ENV = [
  'DISPLAY',
  'XAUTHORITY',
  'XDG_RUNTIME_DIR',
  'LANG',
  'LC_ALL',
  'LOGNAME',
  'SHELL',
  'TMPDIR',
  'USER',
];
const LINUX_ONLY =
  'app-smoke runs on Linux only: on other systems the app would read and change your real credential store';
const USAGE = 'usage: node scripts/app-smoke.mjs --app <smoke build of goodboy-desktop>';

const sleep = ({ ms }) => new Promise((done) => setTimeout(done, ms));

const git = ({ cwd, args }) =>
  execFileSync(
    'git',
    ['-c', 'user.name=Rowan', '-c', 'user.email=rowan@harborline.test', ...args],
    {
      cwd,
      stdio: 'ignore',
    },
  );

const stage = () => {
  const root = mkdtempSync(join(tmpdir(), 'goodboy-smoke-'));
  const home = join(root, 'home');
  const bin = join(root, 'bin');
  const project = join(home, EXPECTED.folder, EXPECTED.project);
  mkdirSync(project, { recursive: true });
  mkdirSync(bin);
  for (const name of FAKE_FILES) {
    cpSync(join(FAKE_CLI, name), join(bin, name), { recursive: true });
  }
  writeFileSync(join(home, '.profile'), `export PATH="${bin}:$PATH"\n`);
  writeFileSync(join(project, 'README.md'), '# ledger-core\n');
  git({ cwd: project, args: ['init', '--initial-branch=main'] });
  git({ cwd: project, args: ['add', '.'] });
  git({ cwd: project, args: ['commit', '--message=start'] });
  return { root, home, bin, project, db: join(home, '.goodboy', 'smoke.db') };
};

const readDatabase = ({ file, read, onError }) => {
  if (!existsSync(file)) {
    return null;
  }
  const database = new DatabaseSync(file, { readOnly: true });
  try {
    return read(database);
  } catch (error) {
    onError?.({ error });
    return null;
  } finally {
    database.close();
  }
};

const driverResultOf = ({ file }) =>
  readDatabase({
    file,
    read: (database) =>
      database.prepare("SELECT value FROM settings WHERE key = 'smoke.result'").get()?.value ??
      null,
  });

const problemsOf = ({ file, result }) => {
  if (result !== 'ok') {
    return [result ?? `the page reported nothing within ${TIMEOUT_MS} ms`];
  }
  const reasons = [];
  const facts = readDatabase({
    file,
    onError: ({ error }) => reasons.push(error.message),
    read: (database) => ({
      version: database.prepare('SELECT max(version) AS value FROM schema_version').get().value,
      projects: database
        .prepare('SELECT name FROM projects')
        .all()
        .map((row) => row.name),
      hasReply:
        database
          .prepare('SELECT count(*) AS value FROM turn_events WHERE instr(payload, ?) > 0')
          .get(EXPECTED.reply).value > 0,
    }),
  });
  if (facts === null) {
    return [`the database could not be read: ${reasons.join()}`];
  }
  return [
    facts.version > 0 ? null : 'no migration ran',
    facts.projects.join() === EXPECTED.project ? null : `projects: ${facts.projects.join()}`,
    facts.hasReply ? null : 'the reply is on screen but not in turn_events',
  ].filter((problem) => problem !== null);
};

const hasEnded = ({ child }) => child.exitCode !== null || child.signalCode !== null;

const stop = async ({ child, exit }) => {
  child.kill('SIGTERM');
  await Promise.race([exit, sleep({ ms: STOP_MS })]);
  if (!hasEnded({ child })) {
    child.kill('SIGKILL');
    await exit;
  }
};

const removeStage = ({ root }) => {
  try {
    rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  } catch (error) {
    process.stderr.write(`could not remove ${root}: ${error.message}\n`);
  }
};

const run = async ({ app, staged }) => {
  const output = [];
  const child = spawn(app, [], {
    cwd: staged.home,
    env: {
      ...Object.fromEntries(
        KEPT_ENV.flatMap((name) =>
          process.env[name] === undefined ? [] : [[name, process.env[name]]],
        ),
      ),
      HOME: staged.home,
      XDG_CONFIG_HOME: join(staged.home, '.config'),
      XDG_DATA_HOME: join(staged.home, '.local', 'share'),
      XDG_CACHE_HOME: join(staged.home, '.cache'),
      PATH: `${staged.bin}${delimiter}${process.env.PATH}`,
      GOODBOY_DB_FILE: staged.db,
      DBUS_SESSION_BUS_ADDRESS: 'disabled:',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', (chunk) => output.push(chunk));
  child.stderr.on('data', (chunk) => output.push(chunk));
  const exit = new Promise((done) => {
    child.once('exit', done);
    child.once('error', (error) => {
      output.push(Buffer.from(`${error.message}\n`));
      done();
    });
  });
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
      child.kill('SIGKILL');
      removeStage({ root: staged.root });
      process.exit(1);
    });
  }
  const deadline = Date.now() + TIMEOUT_MS;
  let result = child.pid === undefined ? 'the app did not start' : null;
  while (result === null && Date.now() < deadline) {
    await sleep({ ms: POLL_MS });
    result = driverResultOf({ file: staged.db });
    if (hasEnded({ child })) {
      result ??= `the app ended on its own: ${child.signalCode ?? `code ${child.exitCode}`}`;
    }
  }
  const problems = problemsOf({ file: staged.db, result });
  if (child.pid !== undefined) {
    await stop({ child, exit });
  }
  if (problems.length > 0) {
    const breadcrumbs = join(staged.home, '.goodboy', 'boot-breadcrumbs.log');
    process.stderr.write(`${problems.join('\n')}\n\n`);
    process.stderr.write(existsSync(breadcrumbs) ? readFileSync(breadcrumbs, 'utf8') : '');
    process.stderr.write(`${Buffer.concat(output).toString('utf8').slice(-LOG_TAIL)}\n`);
  }
  return problems.length === 0;
};

const index = process.argv.indexOf('--app');
const app = index === -1 ? undefined : process.argv[index + 1];
if (app === undefined) {
  process.stderr.write(`${USAGE}\n`);
  process.exit(2);
}
if (process.platform !== 'linux') {
  process.stderr.write(`${LINUX_ONLY}\n`);
  process.exit(2);
}
const staged = stage();
const isOk = await run({ app: resolve(app), staged }).finally(() =>
  removeStage({ root: staged.root }),
);
process.stdout.write(isOk ? 'app smoke: ok\n' : 'app smoke: failed\n');
process.exitCode = isOk ? 0 : 1;
