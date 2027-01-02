import {
  pullRequestAskTextOf,
  type KnownPullRequest,
  pullRequestTextVersionOf,
  type ResultPublish,
  type ResultPullRequest,
} from '@goodboy/core/auto';
import { extractScribeText, type ExtractedScribeText } from '@goodboy/core/context';
import type { AutoAttempt, AutoDelegation, AutoTree } from '@goodboy/db';
import { readIsPullRequestDraftAsked } from '../../reach/readIsPullRequestDraftAsked';
import { holdingRuleOf } from '../level/holdingRuleOf';
import { readHoldingRules } from '../level/readHoldingRules';
import { readPublishPermissions } from '../level/readPublishPermissions';
import type { AgentVerbContext } from '../verbContext';
import { holdScribePullRequest } from './holdScribePullRequest';
import { pullRequestPushGateOf } from './pullRequestPushGateOf';
import { runMergeOf } from './runMergeOf';
import { runMergeResultOf } from './runMergeResultOf';

const NO_TEXT = 'Scribe wrote no title or description.';
const KEPT_NOTE = 'A person edited the text, so it was kept.';
type Params = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
  readonly delegation: AutoDelegation;
  readonly attempt: AutoAttempt;
  readonly mountId: string;
  readonly assistantText: string;
};

export type ScribePublicationOutcome =
  | Readonly<{ kind: 'failed'; message: string }>
  | Readonly<{
      kind: 'done';
      line: string;
      pullRequest: ResultPullRequest | null;
      raisedPush: ResultPublish | null;
    }>;

type LiveParams = Omit<Params, 'assistantText'> & {
  readonly output: ExtractedScribeText;
  readonly live: KnownPullRequest;
};

const settleOnLivePullRequest = async ({
  ctx,
  tree,
  delegation,
  attempt,
  mountId,
  output,
  live,
}: LiveParams): Promise<ScribePublicationOutcome> => {
  const published = await ctx.ports.publishScribePullRequest({
    sessionId: tree.sessionId,
    mountId,
    agentId: delegation.childAgentId,
    output,
    sha: null,
    isDraft: live.state === 'draft',
  });
  if (published.kind === 'failed') {
    return published;
  }
  const merge = await runMergeOf({ ctx, delegation });
  const { note, ask } = await runMergeResultOf({
    ctx,
    merge,
    delegation,
    sessionId: tree.sessionId,
    mountId,
    number: published.number,
    sha: published.headSha ?? null,
    isDraft: live.state === 'draft',
  });
  const isKept = published.isKept === true;
  const line = isKept
    ? `Pull request #${published.number} is open and its text was kept because a person edited it: ${published.url}`
    : `Pull request #${published.number} is open and up to date: ${published.url}`;
  return {
    kind: 'done',
    line: note === null ? line : `${line} ${note}`,
    pullRequest: {
      state: 'opened',
      mountId,
      grantId: null,
      textVersion: pullRequestTextVersionOf({
        attemptId: attempt.id,
        title: output.prTitle,
        body: output.prBody,
      }),
      title: output.prTitle,
      body: output.prBody,
      number: published.number,
      url: published.url,
      message: isKept ? KEPT_NOTE : note,
      startedAt: null,
      ...(ask !== null && { merge: ask }),
    },
    raisedPush: null,
  };
};

export const scribePublicationOf = async ({
  ctx,
  tree,
  delegation,
  attempt,
  mountId,
  assistantText,
}: Params): Promise<ScribePublicationOutcome> => {
  const output = extractScribeText(assistantText);
  const hasText = output.prTitle !== null || output.prBody !== null;
  const { pullRequest } = await readPublishPermissions({ db: ctx.db, treeId: tree.id });
  const mount = hasText
    ? (await ctx.ports.loadMounts({ sessionId: tree.sessionId })).find(
        (candidate) => candidate.id === mountId,
      )
    : undefined;
  const live =
    mount === undefined
      ? null
      : await ctx.ports.readKnownPullRequest({
          sessionId: tree.sessionId,
          mountId,
          branch: mount.branch,
        });
  if (live !== null) {
    return settleOnLivePullRequest({ ctx, tree, delegation, attempt, mountId, output, live });
  }
  const rule = holdingRuleOf({
    rules: await readHoldingRules({ db: ctx.db, delegation }),
    act: { kind: 'pullRequest' },
  });
  if (hasText && (pullRequest === 'ask' || rule !== null)) {
    const held = await holdScribePullRequest({ ctx, delegation, attempt, mountId, output, rule });
    if (held.kind === 'failed') {
      return held;
    }
    return {
      kind: 'done',
      line: pullRequestAskTextOf({ pullRequest: held.pullRequest }),
      pullRequest: held.pullRequest,
      raisedPush: null,
    };
  }
  if (!hasText) {
    return { kind: 'failed', message: NO_TEXT };
  }
  const gate = await pullRequestPushGateOf({ ctx, delegation });
  if (gate.kind === 'blocked') {
    return { kind: 'failed', message: gate.message };
  }
  if (gate.kind === 'held') {
    return {
      kind: 'done',
      line: gate.message,
      pullRequest: {
        state: 'awaiting_push',
        mountId,
        grantId: null,
        textVersion: pullRequestTextVersionOf({
          attemptId: attempt.id,
          title: output.prTitle,
          body: output.prBody,
        }),
        title: output.prTitle,
        body: output.prBody,
        number: null,
        url: null,
        message: gate.message,
        startedAt: null,
      },
      raisedPush: gate.raise,
    };
  }
  const merge = await runMergeOf({ ctx, delegation });
  const isDraftAsked = await readIsPullRequestDraftAsked({
    db: ctx.db,
    sessionId: tree.sessionId,
  });
  const isDraft = merge.kind === 'off' || isDraftAsked;
  const published = await ctx.ports.publishScribePullRequest({
    sessionId: tree.sessionId,
    mountId,
    agentId: delegation.childAgentId,
    output,
    sha: gate.sha,
    isDraft,
  });
  if (published.kind === 'failed') {
    return published;
  }
  const { note, ask } = await runMergeResultOf({
    ctx,
    merge,
    delegation,
    sessionId: tree.sessionId,
    mountId,
    number: published.number,
    sha: gate.sha,
    isDraft,
  });
  return {
    kind: 'done',
    line: `Pull request #${published.number} is open: ${published.url}${note === null ? '' : ` ${note}`}`,
    pullRequest: {
      state: 'opened',
      mountId,
      grantId: null,
      textVersion: pullRequestTextVersionOf({
        attemptId: attempt.id,
        title: output.prTitle,
        body: output.prBody,
      }),
      title: output.prTitle,
      body: output.prBody,
      number: published.number,
      url: published.url,
      message: note,
      startedAt: null,
      ...(ask !== null && { merge: ask }),
    },
    raisedPush: null,
  };
};
