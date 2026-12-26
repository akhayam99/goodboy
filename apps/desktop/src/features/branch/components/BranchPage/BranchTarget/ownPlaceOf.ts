import type { BranchControls } from '../../../hooks/useBranchControls';
import type { RequestPlace } from './RequestTargetSelect';

type Params = Pick<BranchControls, 'pullRequestControls' | 'mountId'>;

const OWN_LIVE_ID = 'pullRequest.editDetails';

export const ownPlaceOf = ({ pullRequestControls, mountId }: Params): RequestPlace | null => {
  const { target, actions } = pullRequestControls;
  if (
    target?.kind !== 'pullRequest' ||
    mountId === null ||
    !actions.some((action) => action.id === OWN_LIVE_ID)
  ) {
    return null;
  }
  return { sessionId: target.sessionId, mountId };
};
