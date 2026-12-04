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
  return {
    step,
    total,
    runningCount: running.length,
    sentence: `Now: step ${step} of ${total} · ${running.length} running`,
    segmentKey: segment.key,
  };
};
