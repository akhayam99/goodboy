import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { discoverFiles, parseExceptions } from '../../../../scripts/check-baselines.mjs';
import { baselineUpdateRefusalOf } from './baselineUpdateRefusalOf';
import { raisedBaselinesOf, type BaselineTexts } from './raisedBaselinesOf';

const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..');
const isUpdating = process.env['GOODBOY_UPDATE_BASELINE'] === '1';
const LEDGER = /\.baseline\.json$/;

type PathParams = {
  readonly path: string;
};

const readText = ({ path }: PathParams): string => readFileSync(join(REPO_ROOT, path), 'utf8');

const readLedgers = (): BaselineTexts =>
  Object.fromEntries(
    discoverFiles()
      .filter(({ path }) => LEDGER.test(path))
      .map(({ path }) => [path, readText({ path })]),
  );

let before: BaselineTexts = {};

export const setup = (): void => {
  const refusal = baselineUpdateRefusalOf({ env: process.env });
  if (refusal !== null) {
    throw new Error(refusal);
  }
  before = isUpdating ? readLedgers() : {};
};

export const teardown = (): void => {
  if (!isUpdating) {
    return;
  }
  const raised = raisedBaselinesOf({
    before,
    after: readLedgers(),
    exceptions: parseExceptions({ text: readText({ path: 'baseline-exceptions.json' }) }),
  });
  raised.forEach(({ path }) => writeFileSync(join(REPO_ROOT, path), before[path] ?? ''));
  if (raised.length === 0) {
    return;
  }
  const lines = raised.flatMap((entry) => entry.lines).join('\n');
  process.exitCode = 1;
  console.error(
    `GOODBOY_UPDATE_BASELINE=1 only lowers a count. These went up, so the file was put back as it was:\n${lines}\nFix the code that grew, or stop and tell the owner: only they list a raise in baseline-exceptions.json.`,
  );
};
