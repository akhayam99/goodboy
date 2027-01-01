import { spawnSync } from 'node:child_process';
import { closeSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { redNamesOf } from './redNamesOf.mjs';
import { redTestsOf } from './redTestsOf.mjs';
import { testCountsOf } from './testCountsOf.mjs';

const KILLED = 128;
const LOST_MEMORY = /heap out of memory/;

const launch = ({ root, run, index, logPath, env }) => {
  const reportPath = `${logPath}.${index}.json`;
  rmSync(reportPath, { force: true });
  const isTest = run.args.includes('vitest');
  const args = isTest
    ? [...run.args, '--reporter=default', '--reporter=json', `--outputFile.json=${reportPath}`]
    : run.args;
  const log = openSync(logPath, 'a');
  writeFileSync(log, `$ ${[run.command, ...args].join(' ')}\n`);
  const { status, error } = spawnSync(run.command, args, {
    cwd: join(root, run.cwd),
    env: { ...process.env, ...env, FORCE_COLOR: '0', NO_COLOR: '1' },
    stdio: ['ignore', log, log],
  });
  if (error !== undefined) {
    writeFileSync(log, `${error.message}\n`);
  }
  closeSync(log);
  const names = isTest ? redTestsOf({ reportPath, root }) : [];
  const counts = isTest ? testCountsOf({ reportPath }) : null;
  rmSync(reportPath, { force: true });
  return { status: status ?? KILLED, names, counts };
};

const countsText = ({ results }) => {
  const counts = results.flatMap(({ counts: own }) => (own === null ? [] : [own]));
  if (counts.length === 0) {
    return '';
  }
  const sum = ({ key }) => counts.reduce((total, own) => total + own[key], 0);
  return `${sum({ key: 'tests' })} tests in ${sum({ key: 'files' })} files`;
};

export const runStep = ({ step, root, logPath, packageDirs, env }) => {
  const started = Date.now();
  mkdirSync(dirname(logPath), { recursive: true });
  writeFileSync(logPath, '');
  const results = step.runs.map((run, index) => launch({ root, run, index, logPath, env }));
  const text = readFileSync(logPath, 'utf8');
  const isRed = results.some(({ status }) => status !== 0);
  const names = isRed
    ? [
        ...results.flatMap((result) => result.names),
        ...redNamesOf({ step: step.name, text, root, packageDirs }),
      ]
    : [];
  const wasStopped = results.some(({ status }) => status >= KILLED) || LOST_MEMORY.test(text);
  return {
    isRed,
    names,
    note: [countsText({ results }), step.note].filter((text) => text !== '').join(', '),
    seconds: Math.round((Date.now() - started) / 100) / 10,
    at: new Date().toTimeString().slice(0, 5),
    canKeep: !isRed || (names.length > 0 && !wasStopped),
  };
};
