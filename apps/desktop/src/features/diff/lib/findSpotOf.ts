import type { DiffHunkLine } from '@goodboy/types';

export const PATH_SPOT = 'path';

type HunkParams = {
  readonly hunkIndex: number;
};

export const hunkSpotOf = ({ hunkIndex }: HunkParams): string => `hunk:${hunkIndex}`;

type LineParams = {
  readonly line: DiffHunkLine;
};

export const lineSpotOf = ({ line }: LineParams): string =>
  line.kind === 'del' ? `old:${line.oldLine ?? 0}` : `new:${line.newLine ?? 0}`;
