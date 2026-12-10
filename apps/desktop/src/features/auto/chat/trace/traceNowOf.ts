import { traceCountsOf } from './traceCountsOf';
import type { TraceSegment } from './traceTypes';

export type TraceNow = Readonly<{
  step: number;
  total: number;
  runningCount: number;
  sentence: string;
  segmentKey: string;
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
  const running = segment.model.nodes.filter((node) => node.state === 'running');
  const step = Math.min(...running.map((node) => node.step.number));
  const total = Math.max(1, step, ...segment.model.stepNumbers);
  const counts = traceCountsOf({ trace: segment.model });
  const who =
    running.length === 1
      ? `${running[0]?.card?.roleLabel ?? 'An agent'} is working`
      : `${running.length} agents working`;
  return {
    step,
    total,
    runningCount: running.length,
    sentence: `${who}, ${counts.done} of ${counts.total} done`,
    segmentKey: segment.key,
  };
};
