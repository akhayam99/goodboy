import type { AgentId } from '@goodboy/types';
import { autoCardHeadOf, type AutoCardHead } from '../autoCardHeadOf';
import { stepCountParts } from '../stepCountParts';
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
  readonly askingIds: ReadonlyArray<AgentId>;
};

export const traceHeadOf = ({ trace, isPlanStarted, askingIds }: Params): TraceHead => {
  const delegations = trace.nodes.flatMap((node) => node.delegation ?? []);
  if (delegations.length === 0) {
    return { name: 'Plan', past: 'Planned it', counts: traceFactsOf({ trace, isPlanStarted }) };
  }
  return {
    ...autoCardHeadOf({ delegations }),
    counts: stepCountParts({ counts: traceCountsOf({ trace, askingIds }) })
      .map(({ text }) => text)
      .join(', '),
  };
};
