import { runMergeChoiceOf } from '@goodboy/core/auto';
import type { AutoDelegation } from '@goodboy/db';
import { type PrMergeMethod, type WorkspaceId } from '@goodboy/types';
import { readMergeReach } from '../../reach/readMergeReach';
import { holdingRuleOf } from '../level/holdingRuleOf';
import { readHoldingRules } from '../level/readHoldingRules';
import type { AgentVerbContext } from '../verbContext';

type Params = {
  readonly ctx: Pick<AgentVerbContext, 'db'>;
  readonly delegation: AutoDelegation;
  readonly workspaceId: WorkspaceId;
  readonly isMergeAsked: boolean;
};

export type MergeChoice = Readonly<{
  kind: ReturnType<typeof runMergeChoiceOf>;
  method: PrMergeMethod;
  rule: string | null;
}>;

export const readMergeChoice = async ({
  ctx,
  delegation,
  workspaceId,
  isMergeAsked,
}: Params): Promise<MergeChoice> => {
  const { merging, method } = await readMergeReach({ db: ctx.db, workspaceId });
  const kind = runMergeChoiceOf({ merging, isMergeAsked });
  if (kind === 'off') {
    return { kind, method, rule: null };
  }
  const rule = holdingRuleOf({
    rules: await readHoldingRules({ db: ctx.db, delegation }),
    act: { kind: 'merge' },
  });
  return { kind: rule === null ? kind : 'ask', method, rule };
};
