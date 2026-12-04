import { patchLineCountsOf } from './patchLineCounts';

type CountParams = {
  readonly patch: string;
};

export const changedLinesOfPatch = ({ patch }: CountParams): number =>
  [...patchLineCountsOf({ patch }).values()].reduce(
    (sum, count) => sum + count.added + count.removed,
    0,
  );
