// @vitest-environment node
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'fs';
import { join, relative, sep } from 'path';
import { describe, expect, it } from 'vitest';
import { failOnSlack } from './failOnSlack';

const DESKTOP_SRC = join(__dirname, '..', '..');
const REPO_ROOT = join(DESKTOP_SRC, '..', '..', '..');
const BASELINE_PATH = join(__dirname, 'getby-existence-asserts.baseline.json');
const isUpdatingBaseline = process.env.GOODBOY_UPDATE_BASELINE === '1';

const SKIPPED_DIRECTORIES: ReadonlySet<string> = new Set(['node_modules', 'dist', 'target', 'gen']);
const QUERY_HEAD =
  '\\bexpect\\(\\s*(?:(?:[\\w$.]+|within\\([^()]*(?:\\([^()]*\\)[^()]*)*\\))\\s*\\.\\s*)?(?:getBy|getAllBy)\\w*\\([^;]*?\\)(?:\\s*,)?\\s*\\)\\s*\\.';
const DEFINED_MATCHERS = 'toBeDefined\\(\\)|not\\.toBeNull\\(\\)|not\\.toBeUndefined\\(\\)';
const DESKTOP_QUERY = new RegExp(`${QUERY_HEAD}(?:toBeTruthy\\(\\)|${DEFINED_MATCHERS})`, 'g');
const PACKAGE_QUERY = new RegExp(`${QUERY_HEAD}(?:${DEFINED_MATCHERS})`, 'g');

type Counts = Readonly<Record<string, number>>;

type CountParams = {
  readonly text: string;
  readonly pattern?: RegExp;
};

type RootParams = {
  readonly roots: ReadonlyArray<string>;
  readonly pattern: RegExp;
};

const walk = (directory: string): ReadonlyArray<string> =>
  readdirSync(directory).flatMap((entry) => {
    if (SKIPPED_DIRECTORIES.has(entry)) {
      return [];
    }
    const full = join(directory, entry);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });

const toPath = (full: string): string => relative(REPO_ROOT, full).split(sep).join('/');

const countExistenceQueries = ({ text, pattern = DESKTOP_QUERY }: CountParams): number =>
  (text.match(pattern) ?? []).length;

const PACKAGE_SOURCES: ReadonlyArray<string> = readdirSync(join(REPO_ROOT, 'packages')).map(
  (name) => join(REPO_ROOT, 'packages', name, 'src'),
);

const measureRoots = ({ roots, pattern }: RootParams): ReadonlyArray<readonly [string, number]> =>
  roots
    .filter((root) => existsSync(root))
    .flatMap(walk)
    .filter((full) => /\.test\.tsx?$/.test(full))
    .map(
      (full) =>
        [
          toPath(full),
          countExistenceQueries({ text: readFileSync(full, 'utf8'), pattern }),
        ] as const,
    )
    .filter(([, found]) => found > 0);

const measure = (): Counts =>
  Object.fromEntries(
    [
      ...measureRoots({ roots: [DESKTOP_SRC], pattern: DESKTOP_QUERY }),
      ...measureRoots({ roots: PACKAGE_SOURCES, pattern: PACKAGE_QUERY }),
    ].sort(([left], [right]) => left.localeCompare(right)),
  );

const isCounts = (value: unknown): value is Counts =>
  typeof value === 'object' &&
  value !== null &&
  Object.values(value).every((count) => typeof count === 'number');

const readBaseline = (): Counts => {
  if (!existsSync(BASELINE_PATH)) {
    return {};
  }
  const parsed: unknown = JSON.parse(readFileSync(BASELINE_PATH, 'utf8'));
  return isCounts(parsed) ? parsed : {};
};

describe('an existence check on a getBy query only ever shrinks', () => {
  it('counts a getBy query asserted truthy, defined or non-null, and nothing else', () => {
    const defined = ['.toBe', 'Defined()'].join('');
    const notNull = ['.not', '.toBe', 'Null()'].join('');
    const truthy = ['.toBe', 'Truthy()'].join('');
    const count = (text: string): number => countExistenceQueries({ text });
    expect(count(`expect(screen.getByText('Save'))${truthy};`)).toBe(1);
    expect(count(`expect(getByRole('button'))${truthy};`)).toBe(1);
    expect(count(`expect(screen.getAllByRole('row'))${truthy};`)).toBe(1);
    expect(count(`expect(within(row).getByText('Open'))${truthy};`)).toBe(1);
    expect(count(`expect(\n  screen.getByRole('button', { name: 'Save' }),\n)${truthy};`)).toBe(1);
    expect(count(`expect(screen.getByText('A'))${truthy}; expect(getByText('B'))${truthy};`)).toBe(
      2,
    );
    expect(count(`expect(screen.getByText('Save'))${defined};`)).toBe(1);
    expect(count(`expect(within(row).getByRole('button'))${notNull};`)).toBe(1);
    expect(count(`expect(screen.getAllByRole('row'))${defined};`)).toBe(1);
    expect(count(`expect(screen.queryByText('Save'))${truthy};`)).toBe(0);
    expect(count(`expect(screen.queryByText('Save')).toBeNull();`)).toBe(0);
    expect(count(`expect(screen.queryByText('Save'))${defined};`)).toBe(0);
    expect(count(`expect(result.current.ready)${truthy};`)).toBe(0);
    expect(count(`expect(result.current.ready)${defined};`)).toBe(0);
    expect(count("screen.getByText('Save');")).toBe(0);
  });

  it('keeps counting only defined and non-null checks in the packages, as before', () => {
    const text = `expect(screen.getByText('Save'))${['.toBe', 'Truthy()'].join('')};`;
    expect(countExistenceQueries({ text, pattern: PACKAGE_QUERY })).toBe(0);
  });

  it('finds test files that use the pattern, never an empty sweep', () => {
    expect(Object.keys(measure()).length).toBeGreaterThan(0);
  });

  it('lets no test file assert a getBy query exists beyond its baseline', () => {
    const current = measure();
    if (isUpdatingBaseline) {
      writeFileSync(BASELINE_PATH, `${JSON.stringify(current, null, 2)}\n`);
      return;
    }
    const baseline = readBaseline();
    failOnSlack({ current, baseline });
    const grown = Object.entries(current).flatMap(([path, count]) => {
      const allowed = baseline[path] ?? 0;
      return count > allowed
        ? [`  - ${path}: ${count} (baseline ${allowed}), call the getBy query on its own`]
        : [];
    });
    expect(
      grown,
      `The query throws when the node is missing, so an existence check on it checks nothing. docs/testing.md, Content and rules, says what to write. A cleanup that removes them regenerates the baseline with GOODBOY_UPDATE_BASELINE=1.\n${grown.join('\n')}`,
    ).toEqual([]);
  });
});
