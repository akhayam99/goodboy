import type { TraceModel } from './traceTypes';

export type TraceNow = Readonly<{
  step: number;
  total: number;
  runningCount: number;
  sentence: string;
}>;

type Params = {
  readonly trace: TraceModel;
};

export const traceNowOf = ({ trace }: Params): TraceNow | null => {
  const running = trace.nodes.filter((node) => node.state === 'running');
  if (running.length === 0) {
    return null;
  }
  const step = Math.min(...running.map((node) => node.step.number));
  const total = Math.max(...trace.stepNumbers);
  return {
    step,
    total,
    runningCount: running.length,
    sentence: `Now: step ${step} of ${total} · ${running.length} running`,
  };
};
