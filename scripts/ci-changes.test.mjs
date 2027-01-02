import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  DESKTOP_SHARDS,
  MAX_RELATED_PATHS,
  NEAR_STEPS,
  isBaselineFalling,
  isInertPath,
  lintPartsOf,
  lintScopeOf,
  quickPlanOf,
  shouldRunTests,
  testPlanOf,
  testScopeOf,
} from './ci-changes.mjs';
import { pathsReadOf } from './ci-related-tests.mjs';

const shouldRunTestsForPullRequest = ({ paths }) =>
  shouldRunTests({ eventName: 'pull_request', paths });

describe('shouldRunTests', () => {
  it('runs everything on a push to main', () => {
    assert.equal(shouldRunTests({ eventName: 'push', paths: ['docs/testing.md'] }), true);
    assert.equal(shouldRunTests({ eventName: 'push', paths: [] }), true);
  });

  it('skips the tests when every changed path is inert', () => {
    assert.equal(
      shouldRunTestsForPullRequest({ paths: ['docs/testing.md', 'docs/readme/hero.png'] }),
      false,
    );
    assert.equal(
      shouldRunTestsForPullRequest({
        paths: ['website/src/pages/index.astro', 'website/public/a.webp'],
      }),
      false,
    );
    assert.equal(
      shouldRunTestsForPullRequest({ paths: ['.github/contributor-akhayam99.png'] }),
      false,
    );
    assert.equal(
      shouldRunTestsForPullRequest({ paths: ['.github/pull_request_template.md'] }),
      false,
    );
  });

  it('runs the tests when one changed path is not inert', () => {
    assert.equal(
      shouldRunTestsForPullRequest({ paths: ['docs/testing.md', 'apps/desktop/src/main.tsx'] }),
      true,
    );
    assert.equal(
      shouldRunTestsForPullRequest({ paths: ['website/src/a.astro', 'packages/db/src/index.ts'] }),
      true,
    );
  });

  it('treats markdown that code reads as code', () => {
    assert.equal(shouldRunTestsForPullRequest({ paths: ['CHANGELOG.md'] }), true);
    assert.equal(shouldRunTestsForPullRequest({ paths: ['FEATURES.md'] }), true);
    assert.equal(shouldRunTestsForPullRequest({ paths: ['docs/features/workflows.md'] }), true);
    assert.equal(shouldRunTestsForPullRequest({ paths: ['README.md'] }), true);
    assert.equal(
      shouldRunTestsForPullRequest({ paths: ['docs/changelog/0.13.1/hero.webp'] }),
      true,
    );
    assert.equal(shouldRunTestsForPullRequest({ paths: ['docs/changelog/README.md'] }), true);
  });

  it('treats workflows and actions as code', () => {
    assert.equal(shouldRunTestsForPullRequest({ paths: ['.github/workflows/ci.yml'] }), true);
    assert.equal(shouldRunTestsForPullRequest({ paths: ['.github/workflows/release.yml'] }), true);
    assert.equal(
      shouldRunTestsForPullRequest({ paths: ['.github/actions/setup-workspace/action.yml'] }),
      true,
    );
    assert.equal(shouldRunTestsForPullRequest({ paths: ['.github/dependabot.yml'] }), true);
  });

  it('runs the tests when the diff is empty or unreadable', () => {
    assert.equal(shouldRunTestsForPullRequest({ paths: [] }), true);
    assert.equal(shouldRunTestsForPullRequest({ paths: null }), true);
  });

  it('does not let a look-alike path pass as inert', () => {
    assert.equal(shouldRunTestsForPullRequest({ paths: ['apps/desktop/docs/notes.md'] }), true);
    assert.equal(shouldRunTestsForPullRequest({ paths: ['docsx/a.md'] }), true);
    assert.equal(shouldRunTestsForPullRequest({ paths: ['.github/nested/a.png'] }), true);
  });
});

const scopeForPullRequest = ({ paths }) => testScopeOf({ eventName: 'pull_request', paths });

describe('testScopeOf', () => {
  it('runs the full suite on main, on a merge group and on an unreadable diff', () => {
    const leaf = ['apps/desktop/src/features/palette/rank.ts'];
    assert.equal(testScopeOf({ eventName: 'push', paths: leaf }), 'full');
    assert.equal(testScopeOf({ eventName: 'merge_group', paths: leaf }), 'full');
    assert.equal(scopeForPullRequest({ paths: null }), 'full');
    assert.equal(scopeForPullRequest({ paths: [] }), 'full');
  });

  it('runs nothing on a push whose tree a pull request already tested, and only there', () => {
    const tested = { paths: [], isTreeTested: true };
    assert.equal(testScopeOf({ eventName: 'push', ...tested }), 'none');
    for (const eventName of ['merge_group', 'workflow_dispatch', 'pull_request']) {
      assert.equal(testScopeOf({ eventName, ...tested }), 'full', eventName);
    }
  });

  it('runs nothing when every path is inert', () => {
    assert.equal(scopeForPullRequest({ paths: ['docs/testing.md'] }), 'none');
  });

  it('runs the related tests for source files of the app, the packages and the Rust crate', () => {
    assert.equal(
      scopeForPullRequest({
        paths: [
          'apps/desktop/src/features/palette/rank.ts',
          'packages/core/src/slug/branchName.ts',
          'apps/desktop/src-tauri/src/lib.rs',
          'docs/testing.md',
        ],
      }),
      'related',
    );
  });

  it('runs everything when a path touches shared config, scripts, workflows or guards', () => {
    const touchesEverything = [
      'pnpm-lock.yaml',
      'package.json',
      'apps/desktop/package.json',
      'turbo.json',
      'tsconfig.base.json',
      'eslint.config.mjs',
      'eslint-suppressions.json',
      '.github/workflows/ci.yml',
      '.github/actions/setup-workspace/action.yml',
      'scripts/ci-changes.mjs',
      'apps/desktop/vitest.config.ts',
      'apps/desktop/src/__tests__/regressions/forbidden-patterns.test.ts',
      'apps/desktop/src/test/failOnConsole.ts',
      'packages/core/src/test/hostileSweep.ts',
      'apps/desktop/src/test/console-baseline.json',
      'apps/desktop/src/app/components/MockScene/scenes.txt',
      'apps/desktop/src/styles/tokens.css',
      'CHANGELOG.md',
      'docs/features/board.md',
    ];
    for (const path of touchesEverything) {
      assert.equal(
        scopeForPullRequest({ paths: ['apps/desktop/src/features/palette/rank.ts', path] }),
        'full',
        path,
      );
    }
  });

  it('runs everything when more files changed than a related run is worth', () => {
    const many = Array.from(
      { length: MAX_RELATED_PATHS + 1 },
      (_, index) => `apps/desktop/src/features/palette/file${index}.ts`,
    );
    assert.equal(scopeForPullRequest({ paths: many }), 'full');
    assert.equal(scopeForPullRequest({ paths: many.slice(1) }), 'related');
  });
});

describe('lintScopeOf', () => {
  it('lints the whole tree off a pull request and when shared config changed', () => {
    assert.equal(lintScopeOf({ eventName: 'push', paths: [] }), 'all');
    assert.equal(
      lintScopeOf({ eventName: 'pull_request', paths: ['eslint-suppressions.json'] }),
      'all',
    );
    assert.equal(lintScopeOf({ eventName: 'pull_request', paths: null }), 'all');
  });

  it('lints the changed files of a narrow change, website and docs included', () => {
    assert.equal(
      lintScopeOf({
        eventName: 'pull_request',
        paths: ['apps/desktop/src/features/palette/rank.ts', 'website/src/pages/index.tsx'],
      }),
      'changed',
    );
    assert.equal(lintScopeOf({ eventName: 'pull_request', paths: ['docs/testing.md'] }), 'changed');
  });
});

describe('lintPartsOf', () => {
  it('shares a whole lint between jobs and gives a narrow one to a single job', () => {
    assert.deepEqual(lintPartsOf({ eventName: 'push', paths: [] }), ['1/2', '2/2']);
    assert.deepEqual(
      lintPartsOf({
        eventName: 'pull_request',
        paths: ['apps/desktop/src/features/palette/rank.ts'],
      }),
      ['changed files'],
    );
  });
});

describe('testPlanOf', () => {
  const selection = ({ desktop, isA11yReached = true }) => ({
    desktop: Array.from({ length: desktop }, (_, index) => `src/t${index}.test.ts`),
    desktopTotal: 600,
    isA11yReached,
    packages: [],
  });

  it('keeps every shard for a full run', () => {
    const plan = testPlanOf({ scope: 'full', selection: null });
    assert.equal(plan.desktopShards.length, DESKTOP_SHARDS);
    assert.deepEqual([plan.tests, plan.a11y], [true, true]);
  });

  it('turns every test job off when nothing runs', () => {
    const plan = testPlanOf({ scope: 'none', selection: null });
    assert.deepEqual([plan.tests, plan.a11y], [false, false]);
  });

  it('gives a related run one shard per half a full shard of files', () => {
    assert.deepEqual(
      testPlanOf({ scope: 'related', selection: selection({ desktop: 20 }) }).desktopShards,
      ['1/1'],
    );
    assert.deepEqual(
      testPlanOf({ scope: 'related', selection: selection({ desktop: 100 }) }).desktopShards,
      ['1/4', '2/4', '3/4', '4/4'],
    );
    assert.equal(
      testPlanOf({ scope: 'related', selection: selection({ desktop: 300 }) }).desktopShards.length,
      DESKTOP_SHARDS,
    );
  });

  it('falls back to the full run when the related tests are more than half the suite', () => {
    assert.equal(
      testPlanOf({ scope: 'related', selection: selection({ desktop: 301 }) }).scope,
      'full',
    );
  });

  it('skips a11y only when no related test reaches it', () => {
    const plan = testPlanOf({
      scope: 'related',
      selection: selection({ desktop: 10, isA11yReached: false }),
    });
    assert.equal(plan.a11y, false);
  });
});

const GUARD = 'apps/desktop/src/__tests__/regressions';

const fakeGraph = ({ sources, edges = [] }) => {
  const importers = new Map();
  for (const [target, file] of edges) {
    importers.set(target, new Set([...(importers.get(target) ?? []), file]));
  }
  return { files: Object.keys(sources), importers, sources: new Map(Object.entries(sources)) };
};

const GRAPH = fakeGraph({
  sources: {
    [`${GUARD}/catch-swallow.test.ts`]:
      "import { readFileSync } from 'node:fs';\nconst BASELINE = 'catch-swallow.baseline.json';",
    [`${GUARD}/forbidden-patterns.test.ts`]: "import { readFileSync } from 'node:fs';",
    [`${GUARD}/one-sentence.test.ts`]:
      "import { readFileSync } from 'node:fs';\nconst FILES = ['README.md'];",
    'apps/desktop/src/features/palette/rank.ts': 'export const rank = 1;',
    'apps/desktop/src/features/palette/rank.test.ts': "import { rank } from './rank';",
    'packages/db/src/migrations/map.test.ts':
      "import { readFileSync } from 'node:fs';\nconst DOC = join(ROOT, 'docs', 'architecture', 'table-owners.md');",
  },
  edges: [
    ['apps/desktop/src/features/palette/rank.ts', 'apps/desktop/src/features/palette/rank.test.ts'],
  ],
});

const quickPlanFor = ({ paths, falling = () => true }) =>
  quickPlanOf({ paths, graphOf: () => GRAPH, isFallingOf: falling });

describe('isBaselineFalling', () => {
  const path = `${GUARD}/catch-swallow.baseline.json`;
  const base = JSON.stringify({ 'src/a.ts': 3, 'src/b.ts': 2 });

  it('falls when every entry stays or goes down, a removed entry included', () => {
    const headText = JSON.stringify({ 'src/a.ts': 2 });
    assert.equal(isBaselineFalling({ path, baseText: base, headText }), true);
    assert.equal(isBaselineFalling({ path, baseText: base, headText: null }), true);
  });

  it('grows when one entry goes up even if another goes down', () => {
    const headText = JSON.stringify({ 'src/a.ts': 1, 'src/b.ts': 3 });
    assert.equal(isBaselineFalling({ path, baseText: base, headText }), false);
  });

  it('grows on a new entry and on a new baseline file', () => {
    const headText = JSON.stringify({ 'src/a.ts': 3, 'src/b.ts': 2, 'src/c.ts': 1 });
    assert.equal(isBaselineFalling({ path, baseText: base, headText }), false);
    assert.equal(isBaselineFalling({ path, baseText: null, headText: base }), false);
  });

  it('grows on a new baseline file that is empty or holds only zeros', () => {
    assert.equal(isBaselineFalling({ path, baseText: null, headText: '{}' }), false);
    const zeros = JSON.stringify({ 'src/a.ts': 0 });
    assert.equal(isBaselineFalling({ path, baseText: null, headText: zeros }), false);
  });
});

describe('quickPlanOf on a file that much of the app imports', () => {
  const source = (index) => `apps/desktop/src/shared/step${index}.ts`;
  const chain = Array.from({ length: NEAR_STEPS + 2 }, (_, index) => index);
  const graph = fakeGraph({
    sources: Object.fromEntries(
      chain.flatMap((index) => [
        [source(index), 'export const step = 1;'],
        [source(index).replace('.ts', '.test.ts'), 'step;'],
      ]),
    ),
    edges: chain.flatMap((index) => [
      [source(index), source(index).replace('.ts', '.test.ts')],
      ...(index === 0 ? [] : [[source(index - 1), source(index)]]),
    ]),
  });

  it('runs the tests a few imports away and says how many it leaves to CI', () => {
    const plan = quickPlanOf({
      paths: [source(0)],
      graphOf: () => graph,
      isFallingOf: () => true,
    });
    const near = chain
      .slice(0, NEAR_STEPS)
      .map((index) => `desktop src/shared/step${index}.test.ts`);
    assert.deepEqual(plan.lines, near);
    assert.equal(plan.left, chain.length - near.length);
  });
});

describe('quickPlanOf', () => {
  it('runs only the guard of a baseline that falls', () => {
    const plan = quickPlanFor({ paths: [`${GUARD}/catch-swallow.baseline.json`] });
    assert.deepEqual(plan, {
      scope: 'related',
      isDocRefsRun: false,
      lines: ['desktop src/__tests__/regressions/catch-swallow.test.ts'],
      left: 0,
    });
  });

  it('finds the guard of a ledger baseline by the longest name prefix', () => {
    const plan = quickPlanFor({ paths: [`${GUARD}/forbidden-patterns.param-shape.baseline.json`] });
    assert.deepEqual(plan.lines, ['desktop src/__tests__/regressions/forbidden-patterns.test.ts']);
  });

  it('runs everything when one baseline grows, or when no guard reads it', () => {
    const grows = quickPlanFor({
      paths: [`${GUARD}/catch-swallow.baseline.json`, `${GUARD}/forbidden-patterns.baseline.json`],
      falling: ({ path }) => path.includes('catch-swallow'),
    });
    assert.equal(grows.scope, 'full');
    assert.equal(quickPlanFor({ paths: [`${GUARD}/orphan.baseline.json`] }).scope, 'full');
  });

  it('runs check:doc-refs alone for the doc budget baseline', () => {
    const plan = quickPlanFor({ paths: [`${GUARD}/doc-budget.baseline.json`] });
    assert.deepEqual(plan, { scope: 'related', isDocRefsRun: true, lines: [], left: 0 });
  });

  it('runs the tests that read a doc and check:doc-refs', () => {
    const plan = quickPlanFor({
      paths: ['README.md', 'docs/architecture/table-owners.md', 'FEATURES.md'],
    });
    assert.deepEqual(plan, {
      scope: 'related',
      isDocRefsRun: true,
      lines: [
        'desktop src/__tests__/regressions/one-sentence.test.ts',
        'db src/migrations/map.test.ts',
      ],
      left: 0,
    });
  });

  it('leaves a suppressions file to the lint step', () => {
    assert.equal(quickPlanFor({ paths: ['eslint-suppressions.json'] }).scope, 'none');
    const plan = quickPlanFor({
      paths: ['eslint-suppressions.json', 'apps/desktop/src/features/palette/rank.ts'],
    });
    assert.equal(plan.scope, 'related');
    assert.ok(plan.lines.includes('desktop src/features/palette/rank.test.ts'));
  });

  it('keeps check:doc-refs when a doc or the doc budget joins a full run', () => {
    const shared = quickPlanFor({ paths: ['README.md', 'scripts/gate.sh'] });
    assert.deepEqual(shared, { scope: 'full', isDocRefsRun: true, lines: [], left: 0 });
    const grows = quickPlanFor({
      paths: [`${GUARD}/doc-budget.baseline.json`],
      falling: () => false,
    });
    assert.deepEqual(grows, { scope: 'full', isDocRefsRun: true, lines: [], left: 0 });
  });

  it('keeps the full run for shared code next to a baseline or a doc', () => {
    const plan = quickPlanFor({ paths: ['README.md', `${GUARD}/catch-swallow.test.ts`] });
    assert.equal(plan.scope, 'full');
    assert.equal(quickPlanFor({ paths: ['docs/testing.md'] }).scope, 'none');
  });
});

const REPOSITORY_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const GUARDED_ROOTS = new Set(['website', 'docs']);

const collectTestFiles = ({ directory }) => {
  if (!existsSync(directory)) {
    return [];
  }
  const files = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules') {
        files.push(...collectTestFiles({ directory: path }));
      }
      continue;
    }
    if (/\.test\.tsx?$/.test(entry.name)) {
      files.push(path);
    }
  }
  return files;
};

const collectReferencedPaths = ({ source, file }) =>
  pathsReadOf({ source, file }).filter((path) => GUARDED_ROOTS.has(path.split('/')[0]));

const collectPathsReadByTests = () => {
  const roots = [
    join(REPOSITORY_ROOT, 'apps', 'desktop', 'src'),
    ...readdirSync(join(REPOSITORY_ROOT, 'packages')).map((name) =>
      join(REPOSITORY_ROOT, 'packages', name, 'src'),
    ),
  ];
  const found = new Map();
  for (const file of roots.flatMap((directory) => collectTestFiles({ directory }))) {
    const source = readFileSync(file, 'utf8');
    for (const path of collectReferencedPaths({ source, file: relative(REPOSITORY_ROOT, file) })) {
      found.set(path, [...(found.get(path) ?? []), relative(REPOSITORY_ROOT, file)]);
    }
  }
  return found;
};

describe('paths that tests read from website and docs', () => {
  it('finds the reads this guard is about', () => {
    const paths = [...collectPathsReadByTests().keys()];
    assert.ok(paths.includes('website/src/styles/base.css'), paths.join('\n'));
    assert.ok(paths.includes('docs/changelog'), paths.join('\n'));
    assert.ok(paths.includes('docs/architecture/table-owners.md'), paths.join('\n'));
  });

  it('reads a path given to new URL next to import.meta.url', () => {
    const source =
      "const DOC = fileURLToPath(new URL('../../../../docs/architecture.md', import.meta.url));";
    const file = 'packages/db/src/migrations/a.test.ts';
    assert.deepEqual(collectReferencedPaths({ source, file }), ['docs/architecture.md']);
  });

  it('never classifies a path a test reads as inert', () => {
    const offenders = [];
    for (const [path, files] of collectPathsReadByTests()) {
      const probe = path.split('/').at(-1).includes('.') ? path : `${path}/probe.txt`;
      if (isInertPath({ path: probe })) {
        offenders.push(`${path} (read by ${files.join(', ')})`);
      }
    }
    assert.deepEqual(offenders, []);
  });

  it('keeps the rest of website and docs inert', () => {
    assert.equal(
      shouldRunTestsForPullRequest({ paths: ['website/src/pages/index.astro', 'docs/testing.md'] }),
      false,
    );
    assert.equal(
      shouldRunTestsForPullRequest({ paths: ['website/src/components/Logo.tsx'] }),
      true,
    );
    assert.equal(shouldRunTestsForPullRequest({ paths: ['website/src/styles/base.css'] }), true);
    assert.equal(shouldRunTestsForPullRequest({ paths: ['website/public/favicon.svg'] }), true);
    assert.equal(
      shouldRunTestsForPullRequest({ paths: ['website/scripts/brand-assets/tileMetrics.mjs'] }),
      true,
    );
    assert.equal(shouldRunTestsForPullRequest({ paths: ['docs/changelog'] }), true);
    assert.equal(
      shouldRunTestsForPullRequest({ paths: ['docs/architecture/table-owners.md'] }),
      true,
    );
  });
});
