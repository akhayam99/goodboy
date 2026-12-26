import { runMergeChoiceOf } from '@goodboy/core/auto';
import type { AutoDelegation } from '@goodboy/db';
import { brandId, type WorkspaceId } from '@goodboy/types';
import { readMergeReach } from '../../../reach/readMergeReach';
import type { AgentVerbContext } from '../../verbContext';

type Params = {
  readonly ctx: Pick<AgentVerbContext, 'db'>;
  readonly delegation: AutoDelegation;
};

export const mergeChoiceNowOf = async ({
  ctx,
  delegation,
}: Params): Promise<ReturnType<typeof runMergeChoiceOf>> => {
  const workspaceId = delegation.target['workspaceId'];
  if (typeof workspaceId !== 'string') {
    return 'off';
  }
  const { merging } = await readMergeReach({
    db: ctx.db,
    workspaceId: brandId<WorkspaceId>({ value: workspaceId }),
  });
  return runMergeChoiceOf({ merging, isMergeAsked: true });
};
