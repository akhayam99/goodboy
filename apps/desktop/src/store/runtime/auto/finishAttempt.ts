import {
  autoJobOfName,
  parseRevisionFromTurn,
  type DelegationResultV1,
  type ResultArtifact,
} from '@goodboy/core/auto';
import { captureArtifactFromTurnText } from '@goodboy/core/artifacts';
import { sha256Hex } from '@goodboy/core/slug';
import {
  getArtifact,
  getAutoAttempt,
  getAutoDelegation,
  getAutoTree,
  listArtifactsOfRun,
  registerAutoArtifact,
  type AutoDelegation,
  type AutoTree,
  type NewAutoOutbox,
} from '@goodboy/db';
import { brandId, type ArtifactId, type AutoOutboxId } from '@goodboy/types';
import { closeLeftAsks } from './asks/closeLeftAsks';
import { refuseHopelessAsks } from './asks/refuseHopelessAsks';
import { parkOnBrowserAsk } from './browser/parkOnBrowserAsk';
import { resolveAddressedAttachments } from './attachments/resolveAddressedAttachments';
import { chargeLateAttempt } from './finish/chargeLateAttempt';
import { attemptEnvelope, delegationRoleOf, isArtifactRole } from './attemptEnvelope';
import { canSettleEnding } from './close/canSettleEnding';
import { attemptClosingOf } from './closeNudge/attemptClosingOf';
import { nudgeToClose } from './closeNudge/nudgeToClose';
import { tryFailover } from './failover/tryFailover';
import { landAttemptRevision, type RevisionLanding } from './reviseFailure/landAttemptRevision';
import { needGrantsOf } from './launchGuard/needGrantsOf';
import { returnedRevise } from './reviseFailure/returnedRevise';
import { stoppedRevise } from './reviseFailure/stoppedRevise';
import type { ChildTurnEnded } from './ports';
import { pushSettledPublish } from './settledPush/pushSettledPublish';
import { reviseAskOf } from './reviseFailure/reviseAskOf';
import type { SettleAttemptOutcome } from './settleAttempt';
import type { AgentVerbContext } from './verbContext';
import { verifyAttempt } from './verifyAttempt';
import { attributionOf } from './finish/attributionOf';
import type { Context, ReviseParams } from './finish/reviseParams';
import { isOverQuestionLimit } from './finish/isOverQuestionLimit';
import { plainOutcomeOf } from './finish/plainOutcomeOf';
import { publishRecordOf } from './finish/publishRecordOf';
import { publishedOutcomeOf } from './finish/publishedOutcomeOf';

export type FinishAttemptParams = Readonly<{
  ctx: AgentVerbContext;
  ended: ChildTurnEnded;
}>;

export type FinishAttemptOutcome =
  | Readonly<{ kind: 'paused'; questionId: string }>
  | Readonly<{ kind: 'nudged' }>
  | Readonly<{ kind: 'failover' }>
  | Readonly<{ kind: 'ended'; outcome: string; landing: 'landed' | 'failed' | 'none' }>
  | Readonly<{ kind: 'dropped'; reason: string }>;

const QUESTION_ID_PREFIX = 'question-';

const pausedAttempt = async ({
  ctx,
  ended,
  tree,
  delegation,
  attempt,
  closing,
}: Context): Promise<FinishAttemptOutcome> => {
  const question = closing.question;
  if (question === null) {
    return { kind: 'dropped', reason: 'no_question' };
  }
  const questionId = `${QUESTION_ID_PREFIX}${attempt.id}`;
  const outbox: NewAutoOutbox = {
    id: brandId<AutoOutboxId>({ value: ctx.ports.newId() }),
    treeId: tree.id,
    generation: tree.generation,
    kind: 'question',
    joinKey: `question:${attempt.id}`,
    payload: {
      kind: 'question',
      delegationId: delegation.id,
      attemptId: attempt.id,
      questionId,
      role: delegationRoleOf({ delegation }),
      childAgentId: delegation.childAgentId,
      text: question.text,
      suggestedAnswers: question.suggestedAnswers,
      recommendedAnswer: question.recommendedAnswer,
      ...(question.needs === undefined ? {} : { needs: question.needs }),
    },
    nowMs: ctx.now(),
  };
  const settled = await ctx.scheduler.settleAttempt({
    attemptId: attempt.id,
    generation: ended.generation,
    ending: {
      kind: 'paused',
      questionId,
      costUsd: ended.costUsd,
      resultSnapshot: {
        question: question.text,
        tail: closing.summary,
        ...(question.needs === undefined ? {} : { needs: question.needs }),
      },
    },
    outbox: [outbox],
  });
  return settled.kind === 'settled'
    ? { kind: 'paused', questionId }
    : { kind: 'dropped', reason: settled.reason };
};

type ArtifactsOfParams = {
  readonly ctx: AgentVerbContext;
  readonly delegation: AutoDelegation;
  readonly tree: AutoTree;
  readonly ended: ChildTurnEnded;
};

const capturedArtifacts = async ({
  ctx,
  delegation,
  tree,
  ended,
}: ArtifactsOfParams): Promise<ReadonlyArray<ResultArtifact>> => {
  const captured = await listArtifactsOfRun({
    db: ctx.db,
    agentId: delegation.childAgentId,
    runId: ended.runId,
  });
  const results: ResultArtifact[] = [];
  for (const artifact of captured) {
    await registerAutoArtifact({
      db: ctx.db,
      artifact: {
        artifactId: artifact.artifactId,
        treeId: tree.id,
        kind: artifact.kind,
        ownerAgentId: delegation.childAgentId,
        ownerDelegationId: delegation.id,
        ownerRole: delegation.role,
        nowMs: ctx.now(),
      },
    });
    results.push({
      id: artifact.artifactId,
      kind: artifact.kind,
      title: artifact.title,
      contentHash: sha256Hex(artifact.sourceText),
      revision: artifact.revision,
      baseRevision: null,
    });
  }
  return results;
};

const finishedRevise = async (params: ReviseParams): Promise<FinishAttemptOutcome> => {
  const { ctx, ended, tree, delegation, attempt, closing, attribution } = params;
  const artifactId = delegation.reviseOf;
  const baseRevision = delegation.baseRevision;
  if (artifactId === null || baseRevision === null) {
    return { kind: 'dropped', reason: 'not_a_revise' };
  }
  if (ended.exit === 'cancelled') {
    return stoppedRevise({ ctx, ended, delegation, attempt });
  }
  const base = await getArtifact({
    db: ctx.db,
    artifactId: brandId<ArtifactId>({ value: artifactId }),
  });
  const baseClusters = base?.kind === 'plan' ? (base.metadata.clusters?.length ?? 0) : 0;
  const refusal = ended.exit === 'ok' ? attribution.refusal : null;
  const written =
    ended.exit === 'ok' && refusal === null
      ? parseRevisionFromTurn({
          assistantText: ended.assistantText,
          expectedKind: base?.kind ?? 'plan',
          baseClusterCount: baseClusters,
        })
      : ({ kind: 'failed', reason: refusal === null ? 'no_new_version' : 'ended' } as const);
  const isUnchanged =
    written.kind === 'ok' && base !== null && written.sourceText.trim() === base.sourceText.trim();
  const parsed = isUnchanged ? ({ kind: 'failed', reason: 'no_new_version' } as const) : written;
  const isReturned =
    refusal === null &&
    ended.exit === 'ok' &&
    closing.completion === 'blocked' &&
    closing.returned?.needs != null;
  const artifacts: ReadonlyArray<ResultArtifact> =
    parsed.kind === 'ok' && base !== null
      ? [
          {
            id: artifactId,
            kind: base.kind,
            title: parsed.title,
            contentHash: sha256Hex(parsed.sourceText),
            revision: baseRevision + 1,
            baseRevision,
          },
        ]
      : [];
  const envelope = attemptEnvelope({
    delegation,
    attempt,
    generation: ended.generation,
    exit: ended.exit,
    closing,
    changedFiles: attribution.changedFiles,
    changedTotals: attribution.changedTotals ?? null,
    isChangeListUnsaved: attribution.isChangeListUnsaved === true,
    artifacts,
    artifactPersistence: parsed.kind === 'ok' || isReturned ? 'ok' : 'failed',
    costUsd: ended.costUsd,
    durationMs: ended.durationMs,
  });
  if (envelope.outcome === 'blocked' && refusal === null) {
    return returnedRevise({ ...params, artifactId, envelope });
  }
  const landing: RevisionLanding | null =
    parsed.kind === 'ok'
      ? {
          title: parsed.title,
          sourceText: parsed.sourceText,
          metadata: parsed.metadata,
          ask: await reviseAskOf({ ctx, delegation }),
          sourceTurnId: ended.runId,
        }
      : null;
  const failure = refusal ?? (ended.exit === 'error' ? ended.failure : undefined);
  const settled = await ctx.scheduler.settleAttempt({
    attemptId: attempt.id,
    generation: ended.generation,
    extraStatements: resolveAddressedAttachments({
      treeId: tree.id,
      delegation,
      attempt,
      closing,
      isSuccess: parsed.kind === 'ok' && closing.envelope.verdict === 'ok',
      nowMs: ctx.now(),
    }),
    ending: {
      kind: 'ended',
      outcome: parsed.kind === 'ok' ? 'completed' : 'failed',
      endReason: parsed.kind === 'ok' ? null : (failure ?? parsed.reason),
      costUsd: ended.costUsd,
      resultSnapshot: { envelope, landing },
    },
    ...(parsed.kind === 'failed' && {
      revise: {
        delegationId: delegation.id,
        generation: ended.generation,
        artifactId: brandId<ArtifactId>({ value: artifactId }),
        reason: parsed.reason,
        ...(failure !== undefined && { failure }),
        result: { ...envelope, outcome: 'failed', reason: failure ?? parsed.reason },
      },
    }),
  });
  if (settled.kind === 'dropped') {
    return { kind: 'dropped', reason: settled.reason };
  }
  if (parsed.kind === 'failed') {
    return { kind: 'ended', outcome: 'failed', landing: 'failed' };
  }
  const fresh = await getAutoAttempt({ db: ctx.db, attemptId: attempt.id });
  const landed =
    fresh === null
      ? null
      : await landAttemptRevision({
          ctx,
          sessionId: tree.sessionId,
          delegation,
          attempt: fresh,
          generation: ended.generation,
        });
  return {
    kind: 'ended',
    outcome: landed?.kind === 'failed' ? 'failed' : 'completed',
    landing: landed?.kind === 'landed' || landed?.kind === 'already_landed' ? 'landed' : 'failed',
  };
};

type PersistenceParams = {
  readonly delegation: AutoDelegation;
  readonly artifactCount: number;
  readonly assistantText: string;
};

const artifactPersistenceOf = ({
  delegation,
  artifactCount,
  assistantText,
}: PersistenceParams): DelegationResultV1['artifactPersistence'] => {
  if (artifactCount > 0) {
    return 'ok';
  }
  if (!isArtifactRole({ delegation })) {
    return 'not_applicable';
  }
  const written = captureArtifactFromTurnText({ assistantText, emittingProvider: null });
  return written.status === 'none' ? 'not_written' : 'failed';
};

const finishedPlain = async (params: ReviseParams): Promise<FinishAttemptOutcome> => {
  const { ctx, ended, tree, delegation, attempt, closing, attribution, hasOpenAsk } = params;
  const artifacts = await capturedArtifacts({ ctx, delegation, tree, ended });
  const verification =
    attribution.refusal === null
      ? await verifyAttempt({ ctx, tree, delegation, ended, closing, endHead: attribution.endHead })
      : null;
  const envelope = attemptEnvelope({
    delegation,
    attempt,
    generation: ended.generation,
    exit: ended.exit,
    closing,
    changedFiles: attribution.changedFiles,
    changedTotals: attribution.changedTotals ?? null,
    changedLines: attribution.changedLines,
    isChangeListUnsaved: attribution.isChangeListUnsaved === true,
    remote: attribution.remote,
    verification,
    artifacts,
    artifactPersistence: artifactPersistenceOf({
      delegation,
      artifactCount: artifacts.length,
      assistantText: ended.assistantText,
    }),
    deniedCalls:
      ctx.ports.readDeniedCalls?.({ agentId: ended.childAgentId, runId: ended.runId }) ?? [],
    setAside: attribution.setAside,
    costUsd: ended.costUsd,
    durationMs: ended.durationMs,
  });
  const plain = plainOutcomeOf({ params, envelope });
  if (!hasOpenAsk && (await nudgeToClose({ ...params, envelope, reason: plain.reason }))) {
    return { kind: 'nudged' };
  }
  const { outcome, reason, declared, pullRequest, raisedPush, grants } = await publishedOutcomeOf({
    params,
    envelope,
    plain,
  });
  const publish = (await publishRecordOf({ params, outcome, verification })) ?? raisedPush ?? null;
  const settled: SettleAttemptOutcome = await ctx.scheduler.settleAttempt({
    attemptId: attempt.id,
    generation: ended.generation,
    grants: [
      ...needGrantsOf({
        newId: ctx.ports.newId,
        nowMs: ctx.now(),
        delegation,
        attempt,
        closing,
        outcome,
      }),
      ...(grants ?? []),
    ],
    extraStatements: resolveAddressedAttachments({
      treeId: tree.id,
      delegation,
      attempt,
      closing,
      isSuccess: outcome === 'completed' && closing.envelope.verdict === 'ok',
      nowMs: ctx.now(),
    }),
    ending: {
      kind: 'ended',
      outcome,
      endReason: reason,
      costUsd: ended.costUsd,
      resultSnapshot: {
        envelope: {
          ...envelope,
          outcome,
          reason,
          declared,
          verified: {
            ...envelope.verified,
            ...(publish !== null && { publish }),
            ...(pullRequest !== null && { pullRequest }),
          },
        },
      },
    },
  });
  if (settled.kind !== 'settled') {
    return { kind: 'dropped', reason: settled.reason };
  }
  if (publish?.state === 'pushing') {
    await pushSettledPublish({ ctx, attemptId: attempt.id });
  }
  return { kind: 'ended', outcome, landing: 'none' };
};

export const finishAttempt = async ({
  ctx,
  ended,
}: FinishAttemptParams): Promise<FinishAttemptOutcome> => {
  if (!(await canSettleEnding({ ctx, treeId: ended.treeId }))) {
    return { kind: 'dropped', reason: 'not_owner' };
  }
  const tree = await getAutoTree({ db: ctx.db, treeId: ended.treeId });
  const delegation = await getAutoDelegation({ db: ctx.db, delegationId: ended.delegationId });
  const attempt = await getAutoAttempt({ db: ctx.db, attemptId: ended.attemptId });
  if (tree === null || delegation === null || attempt === null) {
    return { kind: 'dropped', reason: 'unknown' };
  }
  const isCurrent =
    tree.generation === ended.generation &&
    attempt.generation === ended.generation &&
    (attempt.state === 'starting' || attempt.state === 'running') &&
    (attempt.runId === null || attempt.runId === ended.runId);
  if (!isCurrent) {
    if (attempt.runId === ended.runId) {
      await chargeLateAttempt({ db: ctx.db, attempt, costUsd: ended.costUsd, nowMs: ctx.now() });
    }
    return { kind: 'dropped', reason: 'stale' };
  }
  const closing = attemptClosingOf({ ended, delegation, attempt });
  const open = await ctx.ports.readRunAsks({
    sessionId: tree.sessionId,
    agentId: ended.childAgentId,
    runId: ended.runId,
    job: autoJobOfName({ name: delegation.role }),
  });
  const hasEndedWell = ended.exit === 'ok';
  const hasOpenAsk = hasEndedWell && open.length > 0 && delegation.reviseOf === null;
  const context: Context = { ctx, ended, tree, delegation, attempt, closing, hasOpenAsk };
  const parked = await parkOnBrowserAsk(context);
  if (parked !== null) {
    return parked;
  }
  if (
    closing.question !== null &&
    hasEndedWell &&
    !hasOpenAsk &&
    !isOverQuestionLimit({ delegation })
  ) {
    return pausedAttempt(context);
  }
  if (
    !hasOpenAsk &&
    (await tryFailover({ ctx, ended, delegation, attempt, tail: closing.summary }))
  ) {
    closeLeftAsks({ ctx, tree, delegation });
    return { kind: 'failover' };
  }
  await refuseHopelessAsks({ ctx, tree, delegation });
  if (!hasEndedWell) {
    closeLeftAsks({ ctx, tree, delegation });
  }
  const attribution = await attributionOf({ ctx, delegation, attempt, ended });
  return delegation.reviseOf === null
    ? finishedPlain({ ...context, attribution })
    : finishedRevise({ ...context, attribution });
};
