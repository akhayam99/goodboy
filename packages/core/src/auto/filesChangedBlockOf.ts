import { AUTO_FILES_MAX } from './limits';

type Params = {
  readonly paths: ReadonlyArray<string>;
};

export const filesChangedBlockOf = ({ paths }: Params): string => {
  const unique = [...new Set(paths)];
  if (unique.length === 0) {
    return '';
  }
  const shown = unique.slice(-AUTO_FILES_MAX);
  const older = unique.length - shown.length;
  return [
    'FILES YOUR AGENTS CHANGED SO FAR',
    ...(older === 0 ? [] : [`- ${older} more files, changed before these`]),
    ...shown.map((path) => `- ${path}`),
  ].join('\n');
};
