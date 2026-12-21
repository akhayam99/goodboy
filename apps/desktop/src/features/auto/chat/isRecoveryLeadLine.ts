import { isAutoInfrastructureReason } from '@goodboy/core/auto/infrastructure-reason';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';

type Params = {
  readonly view: AutoTreeView;
  readonly text: string;
  readonly atMs: number;
  readonly prevAtMs: number;
  readonly nextAtMs: number;
};

export const isRecoveryLeadLine = ({ view, text, atMs, prevAtMs, nextAtMs }: Params): boolean => {
  if (text.includes('?')) {
    return false;
  }
  const results = view.delegations.filter(
    (delegation) =>
      delegation.state === 'settled' &&
      delegation.settledAt !== null &&
      delegation.settledAt > prevAtMs &&
      delegation.settledAt <= atMs,
  );
  if (results.length === 0) {
    return false;
  }
  const isAllInfrastructure = results.every(
    (delegation) =>
      delegation.outcome === 'failed' && isAutoInfrastructureReason({ reason: delegation.reason }),
  );
  return (
    isAllInfrastructure &&
    view.delegations.some(
      (delegation) => delegation.createdAt > atMs && delegation.createdAt < nextAtMs,
    )
  );
};
