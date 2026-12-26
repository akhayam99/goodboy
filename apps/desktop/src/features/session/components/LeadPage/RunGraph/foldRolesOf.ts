import type { RunGraphRow } from '../../../../auto/graph/runGraphTypes';

type Params = {
  readonly rows: ReadonlyArray<RunGraphRow>;
};

export const foldRolesOf = ({ rows }: Params): string => {
  const counts = new Map<string, number>();
  for (const { noun } of rows) {
    counts.set(noun, (counts.get(noun) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([noun, count]) => (count === 1 ? noun : `${count} ${noun}s`))
    .join(', ');
};
