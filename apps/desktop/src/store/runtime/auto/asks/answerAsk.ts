import { publishOfResult } from '@goodboy/core/auto';
import { getAutoDelegation, getAutoGrant } from '@goodboy/db';
import type { AutoDelegationId } from '@goodboy/types';
import type { AskAnswer, AskAnswerResult } from '../../../../features/auto/askAnswerPort';
import type { AutoRuntime } from '../createAutoRuntime';
import { restartAfterGrant } from '../launchGuard/restartAfterGrant';
import { answerBranchDelete } from './answerBranchDelete';
import { answerGrant } from './answerGrant';
import { answerMerge } from './answerMerge';
import { answerPullRequest } from './answerPullRequest';
import type { LeadAskRef } from './leadAskIdOf';
import { parseLeadAskId } from './parseLeadAskId';
import { tellLeadTheAnswer } from './tellLeadTheAnswer';

export type AskRuntime = Pick<
  AutoRuntime,
  'ctx' | 'confirm' | 'publish' | 'drive' | 'continueChild' | 'say'
>;

type Params = {
  readonly runtime: AskRuntime;
  readonly askId: string;
  readonly answer: AskAnswer;
};

type PushParams = {
  readonly runtime: AskRuntime;
  readonly delegationId: AutoDelegationId;
  readonly sha: string;
  readonly answer: AskAnswer;
};

const answerPush = async ({
  runtime,
  delegationId,
  sha,
  answer,
}: PushParams): Promise<AskAnswerResult> => {
  const delegation = await getAutoDelegation({ db: runtime.ctx.db, delegationId });
  const publish = delegation === null ? null : publishOfResult({ result: delegation.result });
  if (publish?.state !== 'awaiting_confirm' || (publish.sha ?? '') !== sha) {
    return 'settled';
  }
  const done = await runtime.publish({
    act: answer === 'allow' ? 'confirm' : 'decline',
    delegationIds: [delegationId],
  });
  const row = done.rows.find((entry) => entry.delegationId === delegationId);
  if (row === undefined || row.state === 'refused') {
    return 'settled';
  }
  return answer === 'allow' ? 'allowed' : 'declined';
};

type SettleParams = {
  readonly runtime: AskRuntime;
  readonly ref: LeadAskRef;
  readonly answer: AskAnswer;
};

const settleAsk = async ({ runtime, ref, answer }: SettleParams): Promise<AskAnswerResult> => {
  if (ref.kind === 'start') {
    const outcome = await runtime.confirm({
      delegationId: ref.delegationId,
      decision: answer === 'allow' ? 'confirm' : 'decline',
    });
    if (outcome === 'lost') {
      return 'settled';
    }
    if (outcome === 'refused') {
      return 'refused';
    }
    return outcome === 'confirmed' ? 'allowed' : 'declined';
  }
  if (ref.kind === 'push') {
    return answerPush({ runtime, delegationId: ref.delegationId, sha: ref.sha, answer });
  }
  if (ref.kind === 'merge') {
    return answerMerge({
      ctx: runtime.ctx,
      delegationId: ref.delegationId,
      sha: ref.sha,
      answer,
    });
  }
  const grant = await getAutoGrant({ db: runtime.ctx.db, grantId: ref.grantId });
  if (grant?.kind === 'pull_request') {
    return answerPullRequest({ ctx: runtime.ctx, grant, answer });
  }
  if (grant?.kind === 'branch_delete') {
    return answerBranchDelete({ ctx: runtime.ctx, grant, answer });
  }
  const outcome = await answerGrant({ ctx: runtime.ctx, grantId: ref.grantId, answer });
  if (outcome.treeId !== null) {
    await runtime.drive(outcome.treeId);
  }
  if (grant !== null && outcome.result !== 'settled') {
    await restartAfterGrant({ runtime, grant, answer });
  }
  return outcome.result;
};

export const answerAsk = async ({ runtime, askId, answer }: Params): Promise<AskAnswerResult> => {
  const ref = parseLeadAskId({ askId });
  if (ref === null) {
    return 'settled';
  }
  const result = await settleAsk({ runtime, ref, answer });
  if (result === 'allowed' || result === 'declined') {
    await tellLeadTheAnswer({ runtime, ref, answer });
  }
  return result;
};
