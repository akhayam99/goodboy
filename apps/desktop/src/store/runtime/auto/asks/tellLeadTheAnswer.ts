import { pullRequestOfResult } from '@goodboy/core/auto';
import { getAutoDelegation, getAutoGrant, type AutoDelegation } from '@goodboy/db';
import type { AskAnswer } from '../../../../features/auto/askAnswerPort';
import type { AutoRuntime } from '../createAutoRuntime';
import { leadAskIdOf, type LeadAskRef } from './leadAskIdOf';

type Params = {
  readonly runtime: Pick<AutoRuntime, 'ctx' | 'say'>;
  readonly ref: LeadAskRef;
  readonly answer: AskAnswer;
};

type GrantNoteParams = {
  readonly isAllowed: boolean;
  readonly kind: string;
  readonly subject: string;
};

const grantNoteOf = ({ isAllowed, kind, subject }: GrantNoteParams): string => {
  if (kind === 'pull_request') {
    return isAllowed
      ? `The user allowed opening the pull request for ${subject}.`
      : `The user declined opening the pull request for ${subject}. Its text is kept.`;
  }
  if (kind === 'branch_delete') {
    return isAllowed
      ? `The user allowed it and the remote branch ${subject} was deleted.`
      : `The user did not allow deleting the remote branch ${subject}. It is still there.`;
  }
  const what = kind === 'dependency' ? subject : `a change to ${subject}`;
  return isAllowed ? `The user allowed ${what}.` : `The user did not allow ${what}.`;
};

type MergeNoteParams = {
  readonly delegation: AutoDelegation;
  readonly isAllowed: boolean;
};

const mergeNoteOf = ({ delegation, isAllowed }: MergeNoteParams): string => {
  const number = pullRequestOfResult({ result: delegation.result })?.number ?? null;
  const name = number === null ? 'the pull request' : `pull request #${number}`;
  return isAllowed
    ? `The user said yes: ${name} merges once reviews and checks pass.`
    : `The user said no: ${name} stays open and they merge it. Do not ask for the merge again.`;
};

export const tellLeadTheAnswer = async ({ runtime, ref, answer }: Params): Promise<void> => {
  const { db } = runtime.ctx;
  const isAllowed = answer === 'allow';
  const deliveryId = `ask:${leadAskIdOf({ ref })}:${answer}`;
  if (ref.kind === 'grant') {
    const grant = await getAutoGrant({ db, grantId: ref.grantId });
    if (grant === null) {
      return;
    }
    await runtime.say({
      treeId: grant.treeId,
      text: grantNoteOf({ isAllowed, kind: grant.kind, subject: grant.subject }),
      origin: 'permission',
      deliveryId,
    });
    return;
  }
  const delegation = await getAutoDelegation({ db, delegationId: ref.delegationId });
  if (delegation === null) {
    return;
  }
  if (ref.kind === 'merge') {
    await runtime.say({
      treeId: delegation.treeId,
      text: mergeNoteOf({ delegation, isAllowed }),
      origin: 'permission',
      deliveryId,
    });
    return;
  }
  const text =
    ref.kind === 'start'
      ? `The user ${isAllowed ? 'confirmed' : 'declined'} starting the ${delegation.role}.`
      : `The user ${isAllowed ? 'allowed' : 'declined'} the push of ${ref.sha.slice(0, 7)}.`;
  await runtime.say({ treeId: delegation.treeId, text, origin: 'permission', deliveryId });
};
