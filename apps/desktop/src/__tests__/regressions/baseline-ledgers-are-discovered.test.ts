// @vitest-environment node
import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative, sep } from 'path';
import { describe, expect, it } from 'vitest';

const TESTS_ROOT = join(__dirname, '..');
const REPO_ROOT = join(TESTS_ROOT, '..', '..', '..', '..');
const SKIPPED_DIRECTORIES: ReadonlySet<string> = new Set([
  'node_modules',
  'dist',
  'fixtures',
  '__fixtures__',
]);
const LEDGER_NAME = /\.baseline\.json$/;

type CountsParams = {
  readonly value: unknown;
};

type WalkParams = {
  readonly directory: string;
};

const walk = ({ directory }: WalkParams): ReadonlyArray<string> =>
  readdirSync(directory).flatMap((entry) => {
    if (SKIPPED_DIRECTORIES.has(entry)) {
      return [];
    }
    const full = join(directory, entry);
    return statSync(full).isDirectory() ? walk({ directory: full }) : [full];
  });

const holdsCount = ({ value }: CountsParams): boolean => {
  if (typeof value === 'number') {
    return true;
  }
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  return Object.values(value).some((child) => holdsCount({ value: child }));
};

describe('a count ledger is always one that check:baselines discovers', () => {
  it('finds json files under __tests__, never an empty sweep', () => {
    const ledgers = walk({ directory: TESTS_ROOT }).filter((full) => LEDGER_NAME.test(full));
    expect(ledgers.length).toBeGreaterThan(0);
  });

  it('holds no count in a json file that is not named like a ledger', () => {
    const hidden = walk({ directory: TESTS_ROOT })
      .filter((full) => full.endsWith('.json') && !LEDGER_NAME.test(full))
      .filter((full) => holdsCount({ value: JSON.parse(readFileSync(full, 'utf8')) }))
      .map((full) => `  - ${relative(REPO_ROOT, full).split(sep).join('/')}`);
    expect(
      hidden,
      `check:baselines only reads *.baseline.json, eslint-suppressions*.json and ALLOWED maps, so a count in any other json file is neither budgeted nor ratcheted. Name it *.baseline.json.\n${hidden.join('\n')}`,
    ).toEqual([]);
  });
});
