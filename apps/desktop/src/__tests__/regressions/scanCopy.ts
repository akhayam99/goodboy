import { join, relative, sep } from 'path';
import { sourceText } from '../helpers/sourceText';
import { treeFiles } from '../helpers/treeFiles';
import { scanCopySource, type CopyString } from './scanCopySource';

const SRC_ROOT = join(__dirname, '..', '..');
const SCANNED_ROOTS = ['features', join('app', 'components'), join('shared', 'components')];
const SKIPPED_DIRECTORIES: ReadonlySet<string> = new Set([
  'node_modules',
  '__tests__',
  'testing',
  'MockScene',
]);

type SourceParams = {
  readonly path: string;
};

const isCopySource = ({ path }: SourceParams): boolean =>
  /\.tsx?$/.test(path) && !/\.test\.tsx?$/.test(path) && !path.endsWith('.d.ts');

const SUBJECT_ROOTS = [...SCANNED_ROOTS, join('shared', 'utils'), join('store', 'slices')];

type RootsParams = {
  readonly roots: ReadonlyArray<string>;
};

const pathsOf = ({ roots }: RootsParams): ReadonlyArray<string> =>
  roots
    .flatMap((root) => treeFiles({ directory: join(SRC_ROOT, root), skipped: SKIPPED_DIRECTORIES }))
    .filter((path) => isCopySource({ path }))
    .map((path) => relative(SRC_ROOT, path).split(sep).join('/'));

export const copySourcePaths = (): ReadonlyArray<string> => pathsOf({ roots: SCANNED_ROOTS });

export const readCopySource = ({ path }: SourceParams): string =>
  sourceText({ path: join(SRC_ROOT, path) });

const scannedFiles = new Map<string, ReadonlyArray<CopyString>>();

const copiesOfFile = ({ path }: SourceParams): ReadonlyArray<CopyString> => {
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
