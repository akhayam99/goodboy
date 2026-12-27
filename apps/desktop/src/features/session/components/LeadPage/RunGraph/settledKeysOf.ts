import { rowConditionOf } from '../../../work/rowConditionOf';
import type { WorkEntry } from '../../../work/workTypes';

type Params = {
  readonly entries: ReadonlyArray<Pick<WorkEntry, 'rows'>>;
};

export const settledKeysOf = ({ entries }: Params): ReadonlySet<string> =>
  new Set(
    entries.flatMap(({ rows }) =>
      rows.flatMap(({ row, isRepaired }) => {
        const condition = rowConditionOf({ row });
        return condition === 'done' || condition === 'skipped' || isRepaired ? [row.key] : [];
      }),
    ),
  );
