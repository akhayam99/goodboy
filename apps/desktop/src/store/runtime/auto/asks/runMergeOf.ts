import type { AutoDelegation } from '@goodboy/db';
import { brandId, type PrMergeMethod, type WorkspaceId } from '@goodboy/types';
import type { AgentVerbContext } from '../verbContext';
import { readMergeChoice } from './readMergeChoice';

export const AUTO_MERGE_REFUSED = 'It does not merge by itself: this workspace never merges.';

const NO_WORKSPACE = 'It does not merge by itself: the workspace of this pull request is unknown.';

export type RunMerge =
  | Readonly<{ kind: 'on'; method: PrMergeMethod }>
  | Readonly<{ kind: 'ask'; method: PrMergeMethod; rule: string | null }>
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
  const { kind, method, rule } = await readMergeChoice({
    ctx,
    delegation,
    workspaceId: brandId<WorkspaceId>({ value: workspaceId }),
    isMergeAsked,
  });
  if (kind === 'off') {
    return { kind, note: isMergeAsked ? AUTO_MERGE_REFUSED : null };
  }
  return kind === 'on' ? { kind, method } : { kind, method, rule };
};
