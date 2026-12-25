import { parseUnifiedDiff } from '@goodboy/core/github';
import type { FileDiff } from '@goodboy/types';
import type { FindLine } from '../../../shared/lib/findSources/types';
import { hunkLabel } from '../../../shared/utils/hunkLabel';
import { hunkContextOf } from './hunkContextOf';
import { hunkSpotOf, lineSpotOf, PATH_SPOT } from './findSpotOf';

type FileParams = {
  readonly file: FileDiff;
};

type SpotParams = {
  readonly spot: string;
  readonly text: string;
};

const linesOfFile = ({ file }: FileParams): ReadonlyArray<FindLine> => {
  const { path } = file;
  const lineAt = ({ spot, text }: SpotParams): FindLine => ({
    id: `${path}\n${spot}`,
    path,
    spot,
    text,
  });
  return [
    lineAt({ spot: PATH_SPOT, text: path }),
    ...file.hunks.flatMap((hunk, hunkIndex) => [
      lineAt({
        spot: hunkSpotOf({ hunkIndex }),
        text: hunkContextOf({ label: hunkLabel({ hunk }) }),
      }),
      ...hunk.lines.map((line) => lineAt({ spot: lineSpotOf({ line }), text: line.text })),
    ]),
  ];
};

type Params = {
  readonly files: ReadonlyArray<FileDiff>;
  readonly wholePatch: string | null | undefined;
};

export const findLinesOf = ({ files, wholePatch }: Params): ReadonlyArray<FindLine> | null => {
  if (wholePatch === null) {
    return null;
  }
  if (wholePatch === undefined) {
    return files.flatMap((file) => linesOfFile({ file }));
  }
  const read = new Map(
    parseUnifiedDiff(wholePatch).map((file) => [file.path, file.hunks] as const),
  );
  return files.flatMap((file) =>
    linesOfFile({ file: { ...file, hunks: read.get(file.path) ?? file.hunks } }),
  );
};
