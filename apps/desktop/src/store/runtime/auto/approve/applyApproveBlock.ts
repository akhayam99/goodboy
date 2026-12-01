import {
  approvalOnWordOf,
  approvalRefusalTextOf,
  describeAutoRefusal,
  EMPTY_USER_FACTS,
  type AutoBlock,
  type AutoRefusalCode,
} from '@goodboy/core/auto';
import { insertAutoOutbox, type AutoTree } from '@goodboy/db';
import { brandId, type ArtifactId, type AutoOutboxId } from '@goodboy/types';
import { approveArtifact } from '../approveArtifact';
import { writeRefusal } from '../mount/writeRefusal';
import type { AutoTurnEnded } from '../ports';
import type { AgentVerbContext } from '../verbContext';
import { approvalFactsOf } from './approvalFactsOf';

export type ApproveBlock = Extract<AutoBlock, { action: 'approve' }>;

export type ApproveBlockOutcome =
  Readonly<{ kind: 'applied' }> | Readonly<{ kind: 'refused'; code: AutoRefusalCode }>;

type Params = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
  readonly ended: AutoTurnEnded;
  readonly block: ApproveBlock;
};

type RefuseParams = {
  readonly code: AutoRefusalCode;
  readonly text?: string;
};

type LineParams = {
  readonly revision: number;
};

export const approvedFromMessageLineOf = ({ revision }: LineParams): string =>
  `Approved v${revision} from your message`;

type WakeParams = {
  readonly block: ApproveBlock;
};

const wakeTextOf = ({ block }: WakeParams): string =>
  `The user told you in message ${block.message} to approve plan ${block.artifact} v${block.revision}, and the app approved it for them. It is approved: continue the work, and start the agents that write if the plan calls for them.`;

export const applyApproveBlock = async ({
  ctx,
  tree,
  ended,
  block,
}: Params): Promise<ApproveBlockOutcome> => {
  const refuse = async ({ code, text }: RefuseParams): Promise<ApproveBlockOutcome> => {
    await writeRefusal({
      ctx,
      tree,
      runId: ended.runId,
      action: block.action,
      code,
      text: text ?? describeAutoRefusal({ code }),
      roles: [],
      joinKey: `refusal:${ended.runId}:approve`,
    });
    return { kind: 'refused', code };
  };
  const facts = await approvalFactsOf({ db: ctx.db, tree, artifactId: block.artifact });
  const verdict = approvalOnWordOf({
    artifactId: block.artifact,
    revision: block.revision,
    messageId: block.message,
    plan: facts.plan,
    messages: facts.messages,
  });
  if (verdict.kind === 'refused') {
    return refuse({
      code: verdict.reason === 'stale_revision' ? 'stale_revision' : 'approval_refused',
      text: approvalRefusalTextOf({ reason: verdict.reason }),
    });
  }
  const outcome = await approveArtifact({
    db: ctx.db,
    artifactId: brandId<ArtifactId>({ value: block.artifact }),
    expectedRevision: block.revision,
  });
  if (outcome.kind === 'refused') {
    return refuse({ code: outcome.code });
  }
  if (outcome.kind === 'already_approved') {
    return { kind: 'applied' };
  }
  await ctx.ports.refreshSessionArtifacts({ sessionId: tree.sessionId });
  ctx.ports.noteApproval({
    sessionId: tree.sessionId,
    agentId: ended.agentId,
    runId: ended.runId,
    message: approvedFromMessageLineOf({ revision: outcome.revision }),
  });
  await insertAutoOutbox({
    db: ctx.db,
    outbox: {
      id: brandId<AutoOutboxId>({ value: ctx.ports.newId() }),
      treeId: tree.id,
      generation: tree.generation,
      kind: 'user',
      joinKey: `approval:${ended.runId}`,
      payload: {
        kind: 'user',
        text: wakeTextOf({ block }),
        facts: EMPTY_USER_FACTS,
        origin: 'system',
      },
      nowMs: ctx.now(),
    },
  });
  const revise = outcome.stoppedRevise;
  if (revise !== null && revise.isRunning) {
    await ctx.ports
      .cancelRun({ sessionId: tree.sessionId, agentId: revise.childAgentId, by: 'auto' })
      .catch((error: unknown) => console.error('[auto] stopping the revise failed', error));
  }
  return { kind: 'applied' };
};
