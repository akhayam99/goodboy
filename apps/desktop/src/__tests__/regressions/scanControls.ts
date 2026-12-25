import { existsSync, readFileSync, readdirSync, writeFileSync } from 'fs';
import { join, relative, sep } from 'path';
import { sourceText } from '../helpers/sourceText';
import { treeFiles } from '../helpers/treeFiles';

const REPO_ROOT = join(__dirname, '..', '..', '..', '..', '..');
const SKIPPED_DIRECTORIES: ReadonlySet<string> = new Set([
  'node_modules',
  'dist',
  'target',
  'gen',
  '__tests__',
  'MockScene',
]);

export const IS_UPDATING = process.env.GOODBOY_UPDATE_BASELINE === '1';

export type SourceFile = {
  readonly path: string;
  readonly text: string;
};

export type FileCounts = Readonly<Record<string, number>>;

const TEST_SKIPPED_DIRECTORIES: ReadonlySet<string> = new Set([
  'node_modules',
  'dist',
  'target',
  'gen',
]);

type SourceFilesParams = {
  readonly roots: ReadonlyArray<string>;
  readonly skipped: ReadonlySet<string>;
  readonly isWanted: (path: string) => boolean;
};

const sourceFiles = ({ roots, skipped, isWanted }: SourceFilesParams): ReadonlyArray<SourceFile> =>
  roots
    .flatMap((directory) => treeFiles({ directory, skipped }))
    .filter(isWanted)
    .map((full) => ({
      path: relative(REPO_ROOT, full).split(sep).join('/'),
      text: sourceText({ path: full }),
    }))
    .sort((left, right) => left.path.localeCompare(right.path));

const known = new Map<'product' | 'test', ReadonlyArray<SourceFile>>();

export const productSources = (): ReadonlyArray<SourceFile> => {
  const files =
    known.get('product') ??
    sourceFiles({
      roots: [join(REPO_ROOT, 'apps', 'desktop', 'src'), join(REPO_ROOT, 'packages', 'ui', 'src')],
      skipped: SKIPPED_DIRECTORIES,
      isWanted: (full) => /\.tsx?$/.test(full) && !/\.test\.tsx?$/.test(full),
    });
  known.set('product', files);
  return files;
};

export const testSources = (): ReadonlyArray<SourceFile> => {
  const files =
    known.get('test') ??
    sourceFiles({
      roots: [
        join(REPO_ROOT, 'apps', 'desktop', 'src'),
        ...readdirSync(join(REPO_ROOT, 'packages')).map((name) =>
          join(REPO_ROOT, 'packages', name, 'src'),
        ),
      ],
      skipped: TEST_SKIPPED_DIRECTORIES,
      isWanted: (full) => /\.test\.tsx?$/.test(full),
    });
  known.set('test', files);
  return files;
};

type TagParams = {
  readonly text: string;
  readonly name: string;
};

export const openingTags = ({ text, name }: TagParams): ReadonlyArray<string> => {
  const found: string[] = [];
  const opener = new RegExp(`<${name}(?![A-Za-z0-9])`, 'g');
  for (const match of text.matchAll(opener)) {
    let depth = 0;
    let cursor = match.index + match[0].length;
    while (cursor < text.length) {
      const char = text[cursor];
      depth += char === '{' ? 1 : char === '}' ? -1 : 0;
      if (char === '>' && depth === 0 && text[cursor - 1] !== '=') {
        break;
      }
      cursor += 1;
    }
    found.push(text.slice(match.index, cursor + 1));
  }
  return found;
};

export const domOpeningTags = ({ text }: { readonly text: string }): ReadonlyArray<string> => {
  const found: string[] = [];
  for (const match of text.matchAll(/<([a-z][a-z0-9]*)(?=[\s/>])/g)) {
    let depth = 0;
    let cursor = match.index + match[0].length;
    while (cursor < text.length) {
      const char = text[cursor];
      depth += char === '{' ? 1 : char === '}' ? -1 : 0;
      if (char === '>' && depth === 0 && text[cursor - 1] !== '=') {
        break;
      }
      cursor += 1;
    }
    found.push(text.slice(match.index, cursor + 1));
  }
  return found;
};

export const hasTopLevelAttribute = ({
  tag,
  attribute,
}: {
  readonly tag: string;
  readonly attribute: string;
}): boolean => {
  let depth = 0;
  const pattern = new RegExp(`^${attribute}=`);
  for (let cursor = 0; cursor < tag.length; cursor += 1) {
    const char = tag.charAt(cursor);
    depth += char === '{' ? 1 : char === '}' ? -1 : 0;
    if (depth === 0 && /\s/.test(char) && pattern.test(tag.slice(cursor + 1))) {
      return true;
    }
  }
  return false;
};

export const countMatches = ({
  text,
  pattern,
}: {
  readonly text: string;
  readonly pattern: RegExp;
}): number => (text.match(pattern) ?? []).length;

const isCounts = (value: unknown): value is FileCounts =>
  typeof value === 'object' &&
  value !== null &&
  Object.values(value).every((count) => typeof count === 'number');

export const readBaseline = ({ file }: { readonly file: string }): FileCounts => {
  const path = join(__dirname, file);
  if (!existsSync(path)) {
    return {};
  }
  const parsed: unknown = JSON.parse(readFileSync(path, 'utf8'));
  return isCounts(parsed) ? parsed : {};
};

export const writeBaseline = ({
  file,
  counts,
}: {
  readonly file: string;
  readonly counts: FileCounts;
}): void => {
  writeFileSync(join(__dirname, file), `${JSON.stringify(counts, null, 2)}\n`);
};

export const grownEntries = ({
  current,
  baseline,
}: {
  readonly current: FileCounts;
  readonly baseline: FileCounts;
}): ReadonlyArray<string> =>
  Object.entries(current).flatMap(([path, count]) => {
    const allowed = baseline[path] ?? 0;
    return count > allowed ? [`  - ${path}: ${count} (baseline ${allowed})`] : [];
  });

export const nonZero = ({ counts }: { readonly counts: FileCounts }): FileCounts =>
  Object.fromEntries(Object.entries(counts).filter(([, count]) => count > 0));
