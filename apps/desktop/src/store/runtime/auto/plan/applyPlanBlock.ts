import {
  applyLeadPlanPatch,
  describeAutoRefusal,
  leadPlanChangeLineOf,
  leadPlanCreatedLineOf,
  type AutoBlock,
  type AutoRefusalCode,
} from '@goodboy/core/auto';
import { listAutoDelegations, type AutoTree } from '@goodboy/db';
import { brandId, type ArtifactId } from '@goodboy/types';
import { writeRefusal } from '../mount/writeRefusal';
import type { AutoTurnEnded } from '../ports';
import type { AgentVerbContext } from '../verbContext';
import { readLeadPlan, type LeadPlanRecord } from './readLeadPlan';
import { createLeadPlan, patchLeadPlan } from './writeLeadPlan';

export type PlanBlock = Extract<AutoBlock, { action: 'plan' }>;

export type PlanBlockOutcome =
  Readonly<{ kind: 'applied' }> | Readonly<{ kind: 'refused'; code: AutoRefusalCode }>;

export type ApplyPlanBlockParams = Readonly<{
  ctx: AgentVerbContext;
  tree: AutoTree;
  ended: AutoTurnEnded;
  block: PlanBlock;
  joinSuffix?: string;
}>;

type RefuseParams = {
  readonly code: AutoRefusalCode;
  readonly message: string;
};

type NoteParams = {
  readonly message: string;
};

type LockedParams = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
};

type StepLocks = Readonly<{
  lockedIds: ReadonlyArray<string>;
  liveIds: ReadonlyArray<string>;
}>;

const stepLocksOf = async ({ ctx, tree }: LockedParams): Promise<StepLocks> => {
  const delegations = await listAutoDelegations({ db: ctx.db, treeId: tree.id });
  const planned = delegations.flatMap((delegation) => {
    const step = delegation.request['step'];
    const isOfPlan = typeof delegation.request['planRevision'] === 'number';
    return typeof step === 'string' && isOfPlan ? [{ step, delegation }] : [];
  });
  return {
    lockedIds: planned
      .filter(
        ({ delegation }) => delegation.state !== 'settled' || delegation.outcome === 'completed',
      )
      .map(({ step }) => step),
    liveIds: planned
      .filter(({ delegation }) => delegation.state !== 'settled')
      .map(({ step }) => step),
  };
};

type CurrentParams = {
  readonly current: LeadPlanRecord;
};

const revisionText = ({ current }: CurrentParams): string =>
  `Your plan ${current.artifactId} is at version ${current.revision}`;

export const applyPlanBlock = async ({
  ctx,
  tree,
  ended,
  block,
  joinSuffix = 'plan',
}: ApplyPlanBlockParams): Promise<PlanBlockOutcome> => {
  const refuse = async ({ code, message }: RefuseParams): Promise<PlanBlockOutcome> => {
    await writeRefusal({
      ctx,
      tree,
      runId: ended.runId,
      action: block.action,
      code,
      text: describeAutoRefusal({ code, message }),
      roles: [],
      joinKey: `refusal:${ended.runId}:${joinSuffix}`,
    });
    return { kind: 'refused', code };
  };
  const note = ({ message }: NoteParams): void =>
    ctx.ports.noteApproval({
      sessionId: tree.sessionId,
      agentId: ended.agentId,
      runId: ended.runId,
      message,
    });
  const current = await readLeadPlan({ db: ctx.db, tree });
  const request = block.plan;
  if (request.kind === 'create') {
    if (current !== null) {
      return refuse({
        code: 'spec_invalid',
        message: `${revisionText({ current })}. Change it with a plan patch; never write a second plan`,
      });
    }
    const artifactId = brandId<ArtifactId>({ value: ctx.ports.newId() });
    try {
      await createLeadPlan({
        db: ctx.db,
        tree,
        artifactId,
        title: request.title,
        plan: request.plan,
        nowMs: ctx.now(),
      });
    } catch (error) {
      return refuse({
        code: 'spec_invalid',
        message: `the plan was not saved (${error instanceof Error ? error.message : 'unknown error'}). Nothing was written`,
      });
    }
    await ctx.ports.refreshSessionArtifacts({ sessionId: tree.sessionId });
    note({ message: leadPlanCreatedLineOf({ plan: request.plan }) });
    return { kind: 'applied' };
  }
  if (current === null || current.artifactId !== request.artifact) {
    return refuse({
      code: 'artifact_unknown',
      message:
        current === null
          ? 'You have no plan to change. Write one first, with at least 2 steps'
          : `${request.artifact} is not your plan. ${revisionText({ current })}`,
    });
  }
  if (current.revision !== request.revision) {
    return refuse({
      code: 'stale_revision',
      message: `${revisionText({ current })}, and you changed version ${request.revision}. The plan stays as it is. Read YOUR PLAN and send the change again`,
    });
  }
  const patched = applyLeadPlanPatch({
    plan: current.plan,
    ops: request.ops,
    ...(await stepLocksOf({ ctx, tree })),
  });
  if (patched.kind === 'refused') {
    return refuse({
      code: 'spec_invalid',
      message: `${patched.message}. The plan stays at version ${current.revision}`,
    });
  }
  const line = leadPlanChangeLineOf({
    revision: current.revision + 1,
    changes: patched.changes,
  });
  const saved = await patchLeadPlan({
    db: ctx.db,
    current,
    plan: patched.plan,
    changes: patched.changes,
    line,
    nowMs: ctx.now(),
  });
  if (saved.kind === 'stale') {
    return refuse({
      code: 'stale_revision',
      message: `The plan moved while you changed version ${request.revision}. It stays as it is. Read YOUR PLAN and send the change again`,
    });
  }
  await ctx.ports.refreshSessionArtifacts({ sessionId: tree.sessionId });
  note({ message: line });
  return { kind: 'applied' };
};
