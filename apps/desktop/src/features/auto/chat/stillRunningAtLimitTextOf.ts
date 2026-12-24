import type { AutoTreeView } from '../../../store/slices/auto-view/state';

type Params = {
  readonly view: AutoTreeView;
};

export const stillRunningAtLimitTextOf = ({ view }: Params): string | null => {
  const count = view.delegations.filter(
    (delegation) => delegation.state === 'starting' || delegation.state === 'running',
  ).length;
  if (count === 0) {
    return null;
  }
  return count === 1
    ? 'No new agent starts. The agent still running finishes its work and can spend past the limit.'
    : `No new agent starts. The ${count} agents still running finish their work and can spend past the limit.`;
};
