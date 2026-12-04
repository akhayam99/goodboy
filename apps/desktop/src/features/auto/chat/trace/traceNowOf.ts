import type { TraceSegment } from './traceTypes';

export type TraceNow = Readonly<{
  step: number;
  total: number;
  runningCount: number;
  sentence: string;
}>;

type Params = {
  readonly segments: ReadonlyArray<TraceSegment>;
};

export const traceNowOf = ({ segments }: Params): TraceNow | null => {
  const running = segments.flatMap(({ model }) =>
    model.nodes.filter((node) => node.state === 'running').map((node) => ({ node, model })),
  );
  const first = running[0];
  if (first === undefined) {
    return null;
  }
  const step = Math.min(...running.map(({ node }) => node.step.number));
  const total = Math.max(1, step, ...first.model.stepNumbers);
  return {
    step,
    total,
    runningCount: running.length,
    sentence: `Now: step ${step} of ${total} · ${running.length} running`,
  };
};
