import { autoCardHeadOf, type AutoCardHead } from '../autoCardHeadOf';
import { traceCountsOf } from './traceCountsOf';
import { traceFactsOf } from './traceFactsOf';
import type { TraceModel } from './traceTypes';

export type TraceHead = AutoCardHead &
  Readonly<{
    counts: string;
  }>;

type Params = {
  readonly trace: TraceModel;
  readonly isPlanStarted: boolean;
};

export const traceHeadOf = ({ trace, isPlanStarted }: Params): TraceHead => {
  const delegations = trace.nodes.flatMap((node) => node.delegation ?? []);
  if (delegations.length === 0) {
    return { name: 'Plan', past: 'Planned it', counts: traceFactsOf({ trace, isPlanStarted }) };
  }
  const { done, total, failed } = traceCountsOf({ trace });
  const progress = `${done} of ${total} done`;
  return {
    ...autoCardHeadOf({ delegations }),
    counts: failed === 0 ? progress : `${progress}, ${failed} failed`,
  };
};
