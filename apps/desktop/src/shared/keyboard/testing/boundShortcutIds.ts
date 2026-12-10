import { existsSync, readdirSync, readFileSync, statSync } from 'fs';
import { join, relative, sep } from 'path';
import { bindingsIn } from './bindingsIn';

const REPO_ROOT = join(__dirname, '..', '..', '..', '..', '..', '..');
const SKIPPED_DIRECTORIES: ReadonlySet<string> = new Set(['node_modules', 'dist', 'target', 'gen']);

type DirectoryParams = {
  readonly directory: string;
};

const walk = ({ directory }: DirectoryParams): ReadonlyArray<string> => {
  if (!existsSync(directory)) {
    return [];
  }
  return readdirSync(directory).flatMap((entry) => {
    if (SKIPPED_DIRECTORIES.has(entry)) {
      return [];
    }
    const full = join(directory, entry);
    return statSync(full).isDirectory() ? walk({ directory: full }) : [full];
  });
};

const isProductSource = (path: string): boolean =>
  /\.tsx?$/.test(path) &&
  !path.endsWith('.d.ts') &&
  !/\.test\.tsx?$/.test(path) &&
  !path.includes('/__tests__/') &&
  !path.includes('/testing/') &&
  !path.includes('/test-helpers/');

const sourceRoots = (): ReadonlyArray<string> => [
  join(REPO_ROOT, 'apps', 'desktop', 'src'),
  ...readdirSync(join(REPO_ROOT, 'packages')).map((name) =>
    join(REPO_ROOT, 'packages', name, 'src'),
  ),
];

export const boundShortcutIds = (): ReadonlySet<string> =>
  new Set(
    sourceRoots()
      .flatMap((directory) => walk({ directory }))
      .filter((full) => isProductSource(relative(REPO_ROOT, full).split(sep).join('/')))
      .flatMap((full) => bindingsIn({ text: readFileSync(full, 'utf8') })),
  );
