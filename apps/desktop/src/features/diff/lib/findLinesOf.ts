import { parseUnifiedDiff } from '@goodboy/core/github';
import type { FileDiff } from '@goodboy/types';
import type { FindLine, FindRead } from '../../../shared/lib/findSources/types';
import { hunkLabel } from '../../../shared/utils/hunkLabel';
import type { DiffBodies } from '../components/DiffView/types';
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
  readonly bodies: Pick<DiffBodies, 'patchRead' | 'wholePatch'> | null;
};

export const findLinesOf = ({ files, bodies }: Params): FindRead => {
  const ownLines = () => files.flatMap((file) => linesOfFile({ file }));
  if (bodies === null) {
    return { kind: 'read', lines: ownLines() };
  }
  if (bodies.patchRead === 'failed') {
    return { kind: 'partial', lines: ownLines() };
  }
  if (bodies.wholePatch === null) {
    return { kind: 'reading' };
  }
  const read = new Map(
    parseUnifiedDiff(bodies.wholePatch).map((file) => [file.path, file.hunks] as const),
  );
  const lines = files.flatMap((file) =>
    linesOfFile({ file: { ...file, hunks: read.get(file.path) ?? file.hunks } }),
  );
  return { kind: 'read', lines };
};
