import { hostActionKeyOf } from '@goodboy/core/auto';
import { getAutoDelegation, getAutoTree, type AutoGrant } from '@goodboy/db';
import type { AskAnswer, AskAnswerResult } from '../../../../features/auto/askAnswerPort';
import type { AgentVerbContext } from '../verbContext';
import { answerGrant } from './answerGrant';

type Params = {
  readonly ctx: AgentVerbContext;
  readonly grant: AutoGrant;
  readonly answer: AskAnswer;
};

export const answerBranchDelete = async ({
  ctx,
  grant,
  answer,
}: Params): Promise<AskAnswerResult> => {
  if (grant.state !== 'asked' || !grant.isCurrent) {
    return 'settled';
  }
  if (answer === 'decline') {
    return (await answerGrant({ ctx, grantId: grant.id, answer })).result;
  }
  const delegation =
    grant.delegationId === null
      ? null
      : await getAutoDelegation({ db: ctx.db, delegationId: grant.delegationId });
  const tree = await getAutoTree({ db: ctx.db, treeId: grant.treeId });
  const mountId = delegation?.target['mountId'];
  if (delegation === null || tree === null || typeof mountId !== 'string') {
    return 'settled';
  }
  const action = { kind: 'deleteBranch', name: grant.subject } as const;
  const outcome = await ctx.ports.performHostAction({
    sessionId: tree.sessionId,
    mountId,
    action,
    key: hostActionKeyOf({ treeId: tree.id, action }),
    isConfirmed: true,
  });
  if (outcome.kind !== 'done') {
    throw new Error(outcome.line);
  }
  return (await answerGrant({ ctx, grantId: grant.id, answer })).result;
};
