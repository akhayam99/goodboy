import type { RunGraphRow } from '../../../../auto/graph/runGraphTypes';

type Params = {
  readonly rows: ReadonlyArray<RunGraphRow>;
};

export const usualModelOf = ({ rows }: Params): string | null => {
  const counts = new Map<string, number>();
  for (const { story } of rows) {
    if (story.model !== null) {
      counts.set(story.model, (counts.get(story.model) ?? 0) + 1);
    }
  }
  return [...counts].sort((first, second) => second[1] - first[1])[0]?.[0] ?? null;
};
