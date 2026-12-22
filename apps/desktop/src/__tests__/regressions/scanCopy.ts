import { existsSync, readFileSync, readdirSync, statSync } from 'fs';
import { join, relative, sep } from 'path';

const SRC_ROOT = join(__dirname, '..', '..');
const SCANNED_ROOTS = ['features', join('app', 'components'), join('shared', 'components')];
const SKIPPED_DIRECTORIES: ReadonlySet<string> = new Set([
  'node_modules',
  '__tests__',
  'testing',
  'MockScene',
]);

import { scanCopySource, type CopyString } from './scanCopySource';

type WalkParams = {
  readonly directory: string;
};

const walk = ({ directory }: WalkParams): ReadonlyArray<string> => {
  if (!existsSync(directory)) {
    return [];
  }
  return readdirSync(directory).flatMap((entry) => {
    if (SKIPPED_DIRECTORIES.has(entry)) {
      return [];
    }
    const full = join(directory, entry);
    if (statSync(full).isDirectory()) {
      return walk({ directory: full });
    }
    const isSource =
      /\.tsx?$/.test(entry) && !/\.test\.tsx?$/.test(entry) && !entry.endsWith('.d.ts');
    return isSource ? [full] : [];
  });
};

const SUBJECT_ROOTS = [...SCANNED_ROOTS, join('shared', 'utils'), join('store', 'slices')];

type RootsParams = {
  readonly roots: ReadonlyArray<string>;
};

const pathsOf = ({ roots }: RootsParams): ReadonlyArray<string> =>
  roots
    .flatMap((root) => walk({ directory: join(SRC_ROOT, root) }))
    .map((path) => relative(SRC_ROOT, path).split(sep).join('/'));

export const copySourcePaths = (): ReadonlyArray<string> => pathsOf({ roots: SCANNED_ROOTS });

type ReadParams = {
  readonly path: string;
};

export const readCopySource = ({ path }: ReadParams): string =>
  readFileSync(join(SRC_ROOT, path), 'utf8');

const scannedFiles = new Map<string, ReadonlyArray<CopyString>>();

type FileParams = {
  readonly path: string;
};

const copiesOfFile = ({ path }: FileParams): ReadonlyArray<CopyString> => {
  const known = scannedFiles.get(path);
  if (known !== undefined) {
    return known;
  }
  const copies = scanCopySource({ path, text: readCopySource({ path }) });
  scannedFiles.set(path, copies);
  return copies;
};

export const scanCopy = (): ReadonlyArray<CopyString> =>
  copySourcePaths().flatMap((path) => copiesOfFile({ path }));

export const scanSubjectCopy = (): ReadonlyArray<CopyString> =>
  pathsOf({ roots: SUBJECT_ROOTS }).flatMap((path) => copiesOfFile({ path }));

type DescribeParams = {
  readonly copy: CopyString;
};

export const describeCopy = ({ copy }: DescribeParams): string =>
  `${copy.path}:${copy.line}: ${copy.text.slice(0, 100)}`;
