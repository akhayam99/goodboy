import { runMergeChoiceOf } from '@goodboy/core/auto';
import type { AutoDelegation } from '@goodboy/db';
import { brandId, type PrMergeMethod, type WorkspaceId } from '@goodboy/types';
import { readMergeReach } from '../../reach/readMergeReach';
import type { AgentVerbContext } from '../verbContext';

export const AUTO_MERGE_REFUSED = 'It does not merge by itself: this workspace never merges.';

const NO_WORKSPACE = 'It does not merge by itself: the workspace of this pull request is unknown.';

export type RunMerge =
  | Readonly<{ kind: 'on' | 'ask'; method: PrMergeMethod }>
  | Readonly<{ kind: 'off'; note: string | null }>;

type Params = {
  readonly ctx: AgentVerbContext;
  readonly delegation: AutoDelegation;
};

export const runMergeOf = async ({ ctx, delegation }: Params): Promise<RunMerge> => {
  const isMergeAsked = delegation.request['merge'] === true;
  const workspaceId = delegation.target['workspaceId'];
  if (typeof workspaceId !== 'string') {
    return { kind: 'off', note: isMergeAsked ? NO_WORKSPACE : null };
  }
  const { merging, method } = await readMergeReach({
    db: ctx.db,
    workspaceId: brandId<WorkspaceId>({ value: workspaceId }),
  });
  const kind = runMergeChoiceOf({ merging, isMergeAsked });
  if (kind === 'off') {
    return { kind: 'off', note: isMergeAsked ? AUTO_MERGE_REFUSED : null };
  }
  return { kind, method };
};
