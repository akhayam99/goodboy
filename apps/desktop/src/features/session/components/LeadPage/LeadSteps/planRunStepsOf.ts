import type { LeadPlanDropped } from '@goodboy/core/auto';
import type { AgentId } from '@goodboy/types';
import { traceCountsOf } from '../../../../auto/chat/trace/traceCountsOf';
import { traceProgressStateOf } from '../../../../auto/chat/trace/traceProgressStateOf';
import type { TraceModel } from '../../../../auto/chat/trace/traceTypes';
import type { RunSteps } from './runStepsTypes';

type Params = {
  readonly trace: TraceModel;
  readonly dropped: ReadonlyArray<LeadPlanDropped>;
  readonly askingIds: ReadonlyArray<AgentId>;
};

export const planRunStepsOf = ({ trace, dropped, askingIds }: Params): RunSteps => ({
  heading: 'Plan',
  counts: traceCountsOf({ trace, askingIds }),
  rows: trace.nodes.map((node) => ({
    name: node.title,
    state: traceProgressStateOf({ node, all: trace.nodes, askingIds }),
  })),
  notes: dropped.map(({ title, reason }) =>
    reason === '' ? `${title}. Dropped` : `${title}. Dropped: ${reason}`,
  ),
});
