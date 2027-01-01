import { describe, expect, it } from 'vitest';
import type { FirstCommitEntry, FirstCommitPlan } from '@goodboy/types';
import { publishFilesOf } from './publishFilesOf';

type EntryParams = Partial<FirstCommitEntry> & Pick<FirstCommitEntry, 'key'>;

const entryOf = ({ key, ...rest }: EntryParams): FirstCommitEntry => ({
  key,
  kind: 'included',
  files: 1,
  sample: [key],
  isLeftOut: false,
  canToggle: true,
  isChanged: false,
  ignore: [],
  ...rest,
});

const planOf = (entries: ReadonlyArray<FirstCommitEntry>): FirstCommitPlan => ({
  rootPath: '/work/harborline',
  start: 'changes',
  branch: 'main',
  author: { name: 'Dana Reyes', email: 'dana@example.com', isFallback: false },
  entries,
  hasIgnoreFile: true,
  secretsInHistory: [],
  nested: [],
});

const SECRET = entryOf({
  key: '.env',
  kind: 'secret',
  sample: ['.env'],
  isLeftOut: true,
  canToggle: false,
});
const MODULES = entryOf({
  key: 'node_modules/',
  kind: 'dependencies',
  files: 900,
  isLeftOut: true,
});
const SOURCE = entryOf({ key: 'src/', files: 22 });
const README = entryOf({ key: 'README.md' });

describe('publishFilesOf', () => {
  it('says what goes online and names what stays', () => {
    const files = publishFilesOf({
      plan: planOf([SOURCE, README, SECRET, MODULES]),
      included: [],
      leftOut: [],
    });

    expect(files.count).toBe(23);
    expect(files.line).toBe('23 files go online. 2 left out: .env, node_modules');
    expect(files.entries.map(({ key }) => key)).toEqual([
      '.env',
      'node_modules/',
      'src/',
      'README.md',
    ]);
  });

  it('names a secret before anything else that stays', () => {
    const output = entryOf({ key: 'dist/', kind: 'output', files: 38, isLeftOut: true });

    expect(
      publishFilesOf({ plan: planOf([SOURCE, MODULES, output, SECRET]), included: [], leftOut: [] })
        .line,
    ).toBe('22 files go online. 3 left out: .env, node_modules and 1 more');
  });

  it('counts a long list of left out names without naming each', () => {
    const many = ['one.txt', 'two.txt', 'three.txt', 'four.txt'].map((key) => entryOf({ key }));

    expect(
      publishFilesOf({
        plan: planOf([README, ...many]),
        included: [],
        leftOut: many.map(({ key }) => key),
      }).line,
    ).toBe('1 file goes online. 4 left out: one.txt, two.txt and 2 more');
  });

  it('never lets a secret in, and leaves out only what is new', () => {
    const changed = entryOf({ key: 'app.ts', canToggle: false, isChanged: true });

    const files = publishFilesOf({
      plan: planOf([changed, SECRET]),
      included: ['.env'],
      leftOut: ['app.ts'],
    });

    expect(files.line).toBe('1 file goes online. 1 left out: .env');
  });
});
