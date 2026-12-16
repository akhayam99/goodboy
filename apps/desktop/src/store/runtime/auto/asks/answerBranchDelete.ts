import { hostActionKeyOf, type HostActionOutcome } from '@goodboy/core/auto';
import { getAutoDelegation, getAutoTree, type AutoGrant } from '@goodboy/db';
import type { AskAnswer, AskAnswerResult } from '../../../../features/auto/askAnswerPort';
import type { AgentVerbContext } from '../verbContext';
import { answerGrant } from './answerGrant';

type Params = {
  readonly ctx: AgentVerbContext;
  readonly grant: AutoGrant;
  readonly answer: AskAnswer;
};

type ReopenParams = {
  readonly ctx: AgentVerbContext;
  readonly grant: AutoGrant;
};

const reopenGrant = async ({ ctx, grant }: ReopenParams): Promise<void> => {
  const nowMs = ctx.now();
  await ctx.db.transaction({
    statements: [
      {
        sql: `UPDATE auto_grants SET state = 'asked', answered_at = NULL, updated_at = ?
          WHERE id = ? AND state = 'allowed'`,
        params: [nowMs, grant.id],
      },
      {
        sql: 'UPDATE auto_trees SET phase_rev = phase_rev + 1, updated_at = ? WHERE id = ?',
        params: [nowMs, grant.treeId],
      },
    ],
  });
};

type DeleteParams = {
  readonly ctx: AgentVerbContext;
  readonly grant: AutoGrant;
  readonly run: () => Promise<HostActionOutcome>;
};

const deleteOrReopen = async ({ ctx, grant, run }: DeleteParams): Promise<void> => {
  const outcome = await run().catch(async (error: unknown) => {
    await reopenGrant({ ctx, grant });
    throw error;
  });
  if (outcome.kind !== 'done') {
    await reopenGrant({ ctx, grant });
    throw new Error(outcome.line);
  }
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
  const claimed = await answerGrant({ ctx, grantId: grant.id, answer });
  if (claimed.result !== 'allowed') {
    return 'settled';
  }
  const action = { kind: 'deleteBranch', name: grant.subject } as const;
  await deleteOrReopen({
    ctx,
    grant,
    run: () =>
      ctx.ports.performHostAction({
        sessionId: tree.sessionId,
        mountId,
        action,
        key: hostActionKeyOf({ treeId: tree.id, action }),
        isConfirmed: true,
      }),
  });
  return 'allowed';
};
