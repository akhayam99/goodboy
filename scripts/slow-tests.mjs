import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SLOW_SECONDS = 10;
const RESULT = /[✓❯]\s+unit\s+(\S+\.test\.tsx?) \(\d+ tests?[^)]*\)\s+(\d+)ms/;
const COLOR = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g');
const TARGET = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../apps/desktop/src/test/slow-tests.json',
);

export const secondsOf = ({ log }) =>
  Object.fromEntries(
    log.split('\n').flatMap((line) => {
      const match = RESULT.exec(line.replace(COLOR, ''));
      return match === null ? [] : [[match[1], Number(match[2]) / 1000]];
    }),
  );

const medianOf = ({ values }) => {
  const sorted = [...values].sort((left, right) => left - right);
  return sorted[Math.floor(sorted.length / 2)];
};

export const slowTestsOf = ({ runs }) => {
  const paths = [...new Set(runs.flatMap((run) => Object.keys(run)))].sort();
  return Object.fromEntries(
    paths.flatMap((path) => {
      const seconds = medianOf({
        values: runs.map((run) => run[path]).filter((value) => value !== undefined),
      });
      return seconds >= SLOW_SECONDS ? [[path, Math.round(seconds)]] : [];
    }),
  );
};

const logOf = ({ id }) => {
  const options = { encoding: 'utf8', maxBuffer: 1 << 29 };
  const jobs = execFileSync(
    'gh',
    [
      'api',
      `repos/{owner}/{repo}/actions/runs/${id}/jobs?per_page=100`,
      '--jq',
      '.jobs[] | select(.name | startswith("desktop tests")) | .id',
    ],
    options,
  );
  return jobs
    .trim()
    .split('\n')
    .map((job) =>
      execFileSync(
        'gh',
        ['api', '--allow-escape-sequences', `repos/{owner}/{repo}/actions/jobs/${job}/logs`],
        options,
      ),
    )
    .join('\n');
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const ids = process.argv.slice(2);
  if (ids.length < 3) {
    console.error('usage: node scripts/slow-tests.mjs <green full run id> <id> <id>');
    process.exit(1);
  }
  const slow = slowTestsOf({ runs: ids.map((id) => secondsOf({ log: logOf({ id }) })) });
  writeFileSync(TARGET, `${JSON.stringify(slow, null, 2)}\n`);
  console.log(`${Object.keys(slow).length} slow test files`);
}
