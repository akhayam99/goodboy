import { dirname } from 'path';
import { productSources, type SourceFile } from './scanControls';

export type PageFolder = {
  readonly folder: string;
  readonly files: ReadonlyArray<SourceFile>;
};

type InsideParams = {
  readonly path: string;
  readonly folder: string;
};

const isInside = ({ path, folder }: InsideParams): boolean => path.startsWith(`${folder}/`);

export const pageFoldersOf = (): ReadonlyArray<PageFolder> => {
  const sources = productSources();
  const folders = [
    ...new Set(
      sources.filter(({ text }) => text.includes('<PaneShell')).map(({ path }) => dirname(path)),
    ),
  ].sort((left, right) => left.localeCompare(right));
  return folders.map((folder) => ({
    folder,
    files: sources.filter(({ path }) => isInside({ path, folder })),
  }));
};
