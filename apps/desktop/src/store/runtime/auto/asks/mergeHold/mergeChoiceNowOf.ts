import type { AutoDelegation } from '@goodboy/db';
import { brandId, type WorkspaceId } from '@goodboy/types';
import type { AgentVerbContext } from '../../verbContext';
import { readMergeChoice, type MergeChoice } from '../readMergeChoice';

type Params = {
  readonly ctx: Pick<AgentVerbContext, 'db'>;
  readonly delegation: AutoDelegation;
};

export const mergeChoiceNowOf = async ({
  ctx,
  delegation,
}: Params): Promise<MergeChoice['kind']> => {
  const workspaceId = delegation.target['workspaceId'];
  if (typeof workspaceId !== 'string') {
    return 'off';
  }
  const { kind } = await readMergeChoice({
    ctx,
    delegation,
    workspaceId: brandId<WorkspaceId>({ value: workspaceId }),
    isMergeAsked: true,
  });
  return kind;
};
