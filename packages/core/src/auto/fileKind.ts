import { baseNameOf } from '@goodboy/types/helpers';
import { PACKAGE_MANAGERS, PROTECTED_FILE_PATTERNS, isPathInPattern } from './launchGuard';

export const FILE_KINDS = ['code', 'docs', 'tests', 'config', 'history'] as const;

export type FileKind = (typeof FILE_KINDS)[number];

const MANIFESTS: ReadonlyArray<string> = PACKAGE_MANAGERS.flatMap((manager) => manager.manifests);
const LOCKFILES: ReadonlyArray<string> = PACKAGE_MANAGERS.flatMap((manager) => manager.lockfiles);

const TEST_DIRS: ReadonlyArray<string> = [
  'test',
  'tests',
  '__tests__',
  '__mocks__',
  '__snapshots__',
  '__fixtures__',
  'spec',
  'specs',
  'e2e',
  'fixtures',
  'testdata',
  'testing',
  'snapshots',
];

const TEST_FILE_PATTERNS: ReadonlyArray<RegExp> = [
  /\.(test|spec|e2e)\.[a-z0-9]+$/,
  /\.snap$/,
  /_test\.(go|py|rs|rb|exs?|dart)$/,
  /^test_[^/]*\.py$/,
  /^conftest\.py$/,
  /_spec\.rb$/,
  /(Test|Tests|IT|Spec)\.(java|kt|scala|cs|swift|php)$/,
  /^(vitest|jest|playwright|cypress|karma|ava|mocha)(\.[a-z0-9-]+)?\.config\.[a-z]+$/,
  /^(pytest\.ini|tox\.ini|\.mocharc(\.[a-z]+)?|\.nycrc(\.[a-z]+)?)$/,
];

const RUST_TEST_FILES: ReadonlyArray<string> = ['tests.rs', 'test_utils.rs'];

const DOC_DIRS: ReadonlyArray<string> = ['docs', 'doc', 'documentation'];

const DOC_EXTENSIONS: ReadonlyArray<string> = ['.md', '.mdx', '.rst', '.adoc'];

const DOC_FILE_EXTENSIONS: ReadonlyArray<string> = ['', '.txt', ...DOC_EXTENSIONS];

const DOC_FILES: ReadonlyArray<string> = [
  'changelog',
  'changes',
  'history',
  'readme',
  'license',
  'licence',
  'contributing',
  'authors',
  'notice',
  'security',
  'code_of_conduct',
  'release-notes',
  'releasenotes',
];

const CONFIG_EXTENSIONS: ReadonlyArray<string> = [
  '.json',
  '.jsonc',
  '.json5',
  '.yml',
  '.yaml',
  '.toml',
  '.ini',
  '.cfg',
  '.conf',
  '.env',
  '.properties',
  '.lock',
];

const CONFIG_FILE_PATTERNS: ReadonlyArray<RegExp> = [
  /^\.[a-z0-9_.-]+$/,
  /\.config\.[a-z]+$/,
  /^(dockerfile|makefile|justfile|procfile|gemfile|rakefile|brewfile)(\.[a-z0-9-]+)?$/,
  /^(tsconfig|jsconfig|babel|webpack|rollup|vite|eslint|prettier|tailwind|postcss)[a-z0-9.-]*\.(js|cjs|mjs|ts|json)$/,
];

const HISTORY_ROOT = '.git';

type PathParams = {
  readonly path: string;
};

const cleanPathOf = ({ path }: PathParams): string =>
  path.startsWith('./') ? path.slice(2) : path;

const pathSegmentsOf = ({ path }: PathParams): ReadonlyArray<string> =>
  cleanPathOf({ path }).toLowerCase().split('/');

const isHistoryPath = ({ path }: PathParams): boolean => {
  const clean = cleanPathOf({ path });
  return clean === HISTORY_ROOT || clean.startsWith(`${HISTORY_ROOT}/`);
};

const isConfigGatePath = ({ path }: PathParams): boolean => {
  const name = baseNameOf({ path });
  return (
    MANIFESTS.includes(name) ||
    LOCKFILES.includes(name) ||
    PROTECTED_FILE_PATTERNS.some((pattern) => isPathInPattern({ pattern, path }))
  );
};

const isTestPath = ({ path }: PathParams): boolean => {
  const segments = pathSegmentsOf({ path });
  const name = segments[segments.length - 1] ?? '';
  const directories = segments.slice(0, -1);
  if (directories.some((segment) => TEST_DIRS.includes(segment))) {
    return true;
  }
  if (name.endsWith('.rs') && RUST_TEST_FILES.includes(name)) {
    return true;
  }
  return TEST_FILE_PATTERNS.some((pattern) => pattern.test(name));
};

const isDocsPath = ({ path }: PathParams): boolean => {
  const segments = pathSegmentsOf({ path });
  const name = segments[segments.length - 1] ?? '';
  const directories = segments.slice(0, -1);
  if (directories.some((segment) => DOC_DIRS.includes(segment))) {
    return true;
  }
  const dot = name.lastIndexOf('.');
  const stem = dot > 0 ? name.slice(0, dot) : name;
  const extension = dot > 0 ? name.slice(dot) : '';
  if (DOC_FILES.includes(stem) && DOC_FILE_EXTENSIONS.includes(extension)) {
    return true;
  }
  return DOC_EXTENSIONS.includes(extension);
};

const isConfigPath = ({ path }: PathParams): boolean => {
  const name = baseNameOf({ path }).toLowerCase();
  const dot = name.lastIndexOf('.');
  const extension = dot > 0 ? name.slice(dot) : '';
  return (
    CONFIG_EXTENSIONS.includes(extension) ||
    CONFIG_FILE_PATTERNS.some((pattern) => pattern.test(name))
  );
};

export const kindOf = ({ path }: PathParams): FileKind => {
  if (isHistoryPath({ path })) {
    return 'history';
  }
  if (isConfigGatePath({ path })) {
    return 'config';
  }
  if (isTestPath({ path })) {
    return 'tests';
  }
  if (isDocsPath({ path })) {
    return 'docs';
  }
  return isConfigPath({ path }) ? 'config' : 'code';
};
