import { stepsCountTextOf } from '../../stepsCountTextOf';
import { traceCountsOf } from './traceCountsOf';
import { traceFactsOf } from './traceFactsOf';
import type { TraceModel } from './traceTypes';

export type TraceHead = Readonly<{
  name: string;
  counts: string;
}>;

type Params = {
  readonly trace: TraceModel;
  readonly isPlanStarted: boolean;
};

type PartsParams = {
  readonly parts: ReadonlyArray<string | null>;
};

const headCountsOf = ({ parts }: PartsParams): string =>
  parts.filter((part): part is string => part !== null).join(', ');

export const traceHeadOf = ({ trace, isPlanStarted }: Params): TraceHead => {
  const counts = traceCountsOf({ trace });
  const failed = counts.failed > 0 ? `${counts.failed} failed` : null;
  if (trace.isPlan) {
    const isAwaitingApproval = trace.nodes.every((node) => node.delegation === null);
    return {
      name: 'Plan',
      counts: isAwaitingApproval
        ? traceFactsOf({ trace, isPlanStarted })
        : headCountsOf({
            parts: [`${stepsCountTextOf({ done: counts.done, total: counts.total })} done`, failed],
          }),
    };
  }
  return {
    name: counts.total === 1 ? '1 agent' : `${counts.total} agents`,
    counts: headCountsOf({ parts: [`${counts.done} of ${counts.total} done`, failed] }),
  };
};
