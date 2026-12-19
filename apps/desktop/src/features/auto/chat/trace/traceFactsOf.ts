import type { TraceModel } from './traceTypes';

type Params = {
  readonly trace: TraceModel;
  readonly isPlanStarted: boolean;
};

export const traceFactsOf = ({ trace, isPlanStarted }: Params): string =>
  `${trace.stepNumbers.length} steps · ${isPlanStarted ? 'starting' : 'waiting for approval'}`;
