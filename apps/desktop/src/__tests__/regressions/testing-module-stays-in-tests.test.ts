// @vitest-environment node
import { existsSync, readdirSync, readFileSync, statSync } from 'fs';
import { join, relative, sep } from 'path';
import { describe, expect, it } from 'vitest';

const REPO_ROOT = join(__dirname, '..', '..', '..', '..', '..');

const SKIPPED_DIRECTORIES: ReadonlySet<string> = new Set(['node_modules', 'dist', 'target', 'gen']);
const TESTING_IMPORT = /from\s*['"]@goodboy\/types\/testing['"]/;

const walk = (directory: string): ReadonlyArray<string> => {
  if (!existsSync(directory)) {
    return [];
  }
  return readdirSync(directory).flatMap((entry) => {
    if (SKIPPED_DIRECTORIES.has(entry)) {
      return [];
    }
    const full = join(directory, entry);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
};

const toPath = (full: string): string => relative(REPO_ROOT, full).split(sep).join('/');

const isTypeScript = (path: string): boolean => /\.tsx?$/.test(path) && !path.endsWith('.d.ts');

const isTestSupport = (path: string): boolean =>
  /\.test\.tsx?$/.test(path) ||
  path.endsWith('/storyHarness.ts') ||
  path.includes('/src/test/') ||
  path.includes('/test-helpers/') ||
  path.includes('/testing/');

const sourceRoots = (): ReadonlyArray<string> => [
  join(REPO_ROOT, 'apps', 'desktop', 'src'),
  ...readdirSync(join(REPO_ROOT, 'packages')).map((name) =>
    join(REPO_ROOT, 'packages', name, 'src'),
  ),
];

const allSources = (): ReadonlyArray<string> =>
  sourceRoots()
    .flatMap(walk)
    .map(toPath)
    .filter(isTypeScript)
    .sort((left, right) => left.localeCompare(right));

describe('the test data module stays in tests', () => {
  it('finds test files in every scanned tree, never an empty sweep', () => {
    const tests = allSources().filter(isTestSupport);

    expect(tests.some((path) => path.startsWith('apps/desktop/src/'))).toBe(true);
    expect(tests.some((path) => path.startsWith('packages/core/src/'))).toBe(true);
    expect(tests.some((path) => path.startsWith('packages/db/src/'))).toBe(true);
  });

  it('keeps the test data module out of product code', () => {
    const importers = allSources()
      .filter((path) => !isTestSupport(path))
      .filter((path) => TESTING_IMPORT.test(readFileSync(join(REPO_ROOT, path), 'utf8')));

    expect(importers).toEqual([]);
  });
});
