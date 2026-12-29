import type { AutoTreeView } from '../../store/slices/auto-view/state';
import { traceCountsOf } from './chat/trace/traceCountsOf';
import { traceSegmentsOf } from './chat/trace/traceSegmentsOf';
import { delegationClosedOf } from './delegationClosedOf';

type Params = {
  readonly view: AutoTreeView;
};

export type AutoStepCounts = Readonly<{
  done: number;
  total: number;
}>;

export const autoStepCountsOf = ({ view }: Params): AutoStepCounts => {
  const plan = traceSegmentsOf({ view }).find((segment) => segment.model.isPlan);
  if (plan !== undefined) {
    const { done, total } = traceCountsOf({ trace: plan.model, askingIds: [] });
    return { done, total };
  }
  return {
    done: view.delegations.filter(
      (delegation) => delegation.state === 'settled' || delegationClosedOf({ delegation }) !== null,
    ).length,
    total: view.delegations.length,
  };
};
