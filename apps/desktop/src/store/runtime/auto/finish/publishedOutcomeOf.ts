import {
  storedEnvelopeOf,
  type DelegationResultV1,
  type ResultPublish,
  type ResultPullRequest,
} from '@goodboy/core/auto';
import { brandId } from '@goodboy/types';
import type { AutoGrantId, NewAutoGrant } from '@goodboy/db';
import { delegationRoleOf } from '../attemptEnvelope';
import { extractScribeText } from '@goodboy/core/context';
import { scribeHostActionsOf } from '../asks/scribeHostActionsOf';
import { scribePublicationOf } from '../asks/scribePublicationOf';
import type { PlainOutcome, PlainOutcomeParams } from './plainOutcomeOf';

type PublishedOutcomeParams = PlainOutcomeParams & {
  readonly plain: PlainOutcome;
};

type PublishedOutcome = PlainOutcome & {
  readonly declared: DelegationResultV1['declared'];
  readonly pullRequest: ResultPullRequest | null;
  readonly raisedPush?: ResultPublish | null;
  readonly grants?: ReadonlyArray<NewAutoGrant>;
};

type LeadLineParams = {
  readonly declared: DelegationResultV1['declared'];
  readonly line: string;
};

const withLeadLine = ({ declared, line }: LeadLineParams): DelegationResultV1['declared'] => {
  const envelope = storedEnvelopeOf({ value: declared.envelope });
  return {
    ...declared,
    summary: declared.summary === '' ? line : `${line}. ${declared.summary}`,
    summarySource: declared.summarySource === 'none' ? 'child' : declared.summarySource,
    ...(envelope !== null && { envelope: { ...envelope, said: `${line}. ${envelope.said}` } }),
  };
};

type TextParams = {
  readonly text: string;
};

const hasScribeText = ({ text }: TextParams): boolean => {
  const output = extractScribeText(text);
  return output.prTitle !== null || output.prBody !== null;
};

export const publishedOutcomeOf = async ({
  params,
  envelope,
  plain,
}: PublishedOutcomeParams): Promise<PublishedOutcome> => {
  const { ctx, ended, tree, delegation, attempt } = params;
  const mountId = delegation.target['mountId'];
  const role = delegationRoleOf({ delegation });
  const isPublishable =
    (role === 'scribe' || role === 'git') &&
    plain.outcome === 'completed' &&
    ended.exit === 'ok' &&
    typeof mountId === 'string';
  if (!isPublishable) {
    return { ...plain, declared: envelope.declared, pullRequest: null };
  }
  const actions = await scribeHostActionsOf({
    ctx,
    tree,
    mountId,
    assistantText: ended.assistantText,
    role,
  });
  if (role === 'git') {
    if (actions.isFailed) {
      return {
        outcome: 'failed',
        reason: actions.line ?? '',
        declared: envelope.declared,
        pullRequest: null,
      };
    }
    return {
      ...plain,
      declared:
        actions.line === null
          ? envelope.declared
          : withLeadLine({ declared: envelope.declared, line: actions.line }),
      pullRequest: null,
      grants: actions.askedBranches.map((name): NewAutoGrant => ({
        id: brandId<AutoGrantId>({ value: ctx.ports.newId() }),
        treeId: tree.id,
        delegationId: delegation.id,
        attemptId: attempt.id,
        textVersion: null,
        kind: 'branch_delete',
        subject: name,
        nowMs: ctx.now(),
      })),
    };
  }
  const isHostOnly = actions.line !== null && !hasScribeText({ text: ended.assistantText });
  if (isHostOnly && actions.isFailed) {
    return {
      outcome: 'failed',
      reason: actions.line ?? '',
      declared: envelope.declared,
      pullRequest: null,
    };
  }
  if (isHostOnly) {
    return {
      ...plain,
      declared: withLeadLine({ declared: envelope.declared, line: actions.line ?? '' }),
      pullRequest: null,
    };
  }
  const published = await scribePublicationOf({
    ctx,
    tree,
    delegation,
    attempt,
    mountId,
    assistantText: ended.assistantText,
  });
  if (published.kind === 'failed') {
    return {
      outcome: 'failed',
      reason: published.message,
      declared: envelope.declared,
      pullRequest: null,
    };
  }
  return {
    ...plain,
    declared: withLeadLine({
      declared: envelope.declared,
      line: actions.line === null ? published.line : `${published.line}. ${actions.line}`,
    }),
    pullRequest: published.pullRequest,
    raisedPush: published.raisedPush,
  };
};
