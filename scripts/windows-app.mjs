#!/usr/bin/env node
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { DATA_FOLDER } from './windows-app/dataFolder.mjs';
import { listed } from './windows-app/listed.mjs';
import { PARTS } from './windows-app/parts.mjs';
import { picturesIn } from './windows-app/picturesIn.mjs';
import { processesNow } from './windows-app/processesNow.mjs';
import { stageAgent } from './windows-app/stageAgent.mjs';
import { stageProject } from './windows-app/stageProject.mjs';
import { startOver } from './windows-app/startOver.mjs';
import { treeOf } from './windows-app/treeOf.mjs';
import { windowsNow } from './windows-app/windowsNow.mjs';

const USAGE = 'usage: node scripts/windows-app.mjs --installer <its folder> --pictures <folder>';
const RUNNER_ONLY =
  'windows-app installs and removes the real app, so it runs on a Windows runner of GitHub only';
const CALL_TAIL = 1_500;
const LOG_TAIL = 4_000;
const WORDS_TAIL = 6_000;
const APP_LOG = join(process.env.LOCALAPPDATA ?? '', 'com.goodboy.desktop', 'logs', 'goodboy.log');

const argumentOf = ({ name }) => {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
};

const explain = async ({ stage, part }) => {
  for (const log of [join(DATA_FOLDER, 'boot-breadcrumbs.log'), APP_LOG]) {
    const text = existsSync(log) ? readFileSync(log, 'utf8').slice(-LOG_TAIL) : 'nothing\n';
    process.stderr.write(`${basename(log)}: ${text}`);
  }
  const calls = stage.agent.calls();
  process.stderr.write(`the agent was called: ${calls.map(({ did }) => did)}\n`);
  process.stderr.write(
    `its last call: ${JSON.stringify(calls.at(-1) ?? null).slice(-CALL_TAIL)}\n`,
  );
  if (stage.app === null) {
    stage.pictures.ofScreen({ name: `failure-${part}` });
    return;
  }
  const words = await stage.pictures.wordsOn({ page: stage.app.page });
  process.stderr.write(`on screen: ${words.slice(-WORDS_TAIL)}\n`);
  const processes = treeOf({ processes: processesNow(), root: stage.app.id });
  process.stderr.write(`processes: ${listed({ processes })}\n`);
  await stage.pictures.ofBoth({ page: stage.app.page, name: `failure-${part}` });
};

const withinTime = ({ promise, limitMs }) => {
  let timer;
  const late = new Promise((_, fail) => {
    timer = setTimeout(() => fail(new Error(`no end after ${limitMs} ms`)), limitMs);
  });
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
};

const walk = async ({ stage }) => {
  let isDone = true;
  for (const { name, run, limitMs, isNeeded } of PARTS) {
    const start = Date.now();
    try {
      const done = await withinTime({ promise: run({ stage }), limitMs });
      process.stdout.write(`ok ${name} (${Math.round((Date.now() - start) / 1000)} s): ${done}\n`);
    } catch (error) {
      process.stderr.write(`failed ${name}: ${error.message}\n`);
      await explain({ stage, part: name }).catch((reason) =>
        process.stderr.write(`${reason.message}\n`),
      );
      isDone = false;
      if (isNeeded === true) {
        return false;
      }
      await startOver({ stage }).catch((reason) => process.stderr.write(`${reason.message}\n`));
    }
  }
  return isDone;
};

const run = async ({ installers, pictures }) => {
  const setup = readdirSync(installers).find((file) => file.endsWith('-setup.exe'));
  if (setup === undefined) {
    process.stderr.write(`no installer in ${installers}\n`);
    return 1;
  }
  mkdirSync(pictures, { recursive: true });
  const root = realpathSync.native(mkdtempSync(join(tmpdir(), 'goodboy-app-')));
  const stage = {
    root,
    setup: join(resolve(installers), setup),
    pictures: picturesIn({ folder: resolve(pictures) }),
    windowsBefore: windowsNow(),
    agent: await stageAgent({ root }),
    project: stageProject({
      place: 'Progetti città',
      name: 'ledger-core',
      origin: join(root, 'origin', 'ledger-core.git'),
    }),
    installed: null,
    app: null,
  };
  const isDone = await walk({ stage });
  stage.app?.kill();
  return isDone ? 0 : 1;
};

const main = async () => {
  const installers = argumentOf({ name: '--installer' });
  const pictures = argumentOf({ name: '--pictures' });
  if (installers === undefined || pictures === undefined) {
    process.stderr.write(`${USAGE}\n`);
    return 2;
  }
  if (process.platform !== 'win32' || process.env.GITHUB_ACTIONS !== 'true') {
    process.stderr.write(`${RUNNER_ONLY}\n`);
    return 2;
  }
  return run({ installers, pictures });
};

process.exit(await main());
