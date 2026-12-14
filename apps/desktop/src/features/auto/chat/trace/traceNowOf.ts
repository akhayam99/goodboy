import { traceCountsOf } from './traceCountsOf';
import type { TraceSegment } from './traceTypes';

export type TraceNow = Readonly<{
  segmentKey: string;
  progress: string;
}>;

type Params = {
  readonly segments: ReadonlyArray<TraceSegment>;
};

export const traceNowOf = ({ segments }: Params): TraceNow | null => {
  const segment = segments.find(({ model }) =>
    model.nodes.some((node) => node.state === 'running'),
  );
  if (segment === undefined) {
    return null;
  }
  const counts = traceCountsOf({ trace: segment.model });
  return { segmentKey: segment.key, progress: `${counts.done} of ${counts.total} done` };
};
