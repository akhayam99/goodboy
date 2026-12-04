import type { AutoTreeView } from '../../store/slices/auto-view/state';
import { pluralize } from '../../shared/utils/pluralize';
import { isAutoDelegationReplaced } from './isAutoDelegationReplaced';

type Params = {
  readonly view: AutoTreeView;
};

export const leadAgentCountLineOf = ({ view }: Params): string => {
  const { delegations } = view;
  const counted = delegations.filter(
    (delegation) =>
      !delegation.isAdopted &&
      !(
        delegation.state === 'settled' &&
        delegation.outcome !== 'completed' &&
        isAutoDelegationReplaced({ delegation, delegations })
      ),
  );
  const running = counted.filter(
    (delegation) => delegation.state === 'running' || delegation.state === 'starting',
  ).length;
  const noun = pluralize(counted.length, 'agent');
  return running > 0 && running < counted.length ? `${running} of ${counted.length} agents` : noun;
};
