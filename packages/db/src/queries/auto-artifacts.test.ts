import { describe, expect, it } from 'vitest';
import {
  brandId,
  type AgentId,
  type ArtifactId,
  type AutoAttemptId,
  type AutoBatchId,
  type AutoDelegationId,
  type AutoRequestId,
  type AutoTreeId,
} from '@goodboy/types';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import {
  AUTO_SEED_NOW,
  seedAutoSession,
  seedAutoTree,
  seedPlanArtifact,
} from '../test-helpers/auto-seeds';
import { writeArtifactRevision } from './artifactRevision';
import {
  approveAutoArtifact,
  finishAutoArtifactReviseStatement,
  getAutoArtifact,
  insertAutoArtifactVersionStatement,
  listAutoArtifacts,
  listAutoArtifactVersions,
  registerAutoArtifact,
} from './auto-artifacts';
import { setArtifactStatus } from './artifact';
import { getAutoDelegation, insertAutoDelegationStatement } from './auto-delegations';

const treeId = brandId<AutoTreeId>({ value: 'tree-1' });
const planId = brandId<ArtifactId>({ value: 'plan-1' });

const world = async () => {
  const db = await makeMigratedTestDatabase();
  await seedAutoSession({ db, agentIds: ['agent-planner'] });
  await seedAutoTree({ db });
  await seedPlanArtifact({ db, id: planId, agentId: 'agent-planner' });
  await registerAutoArtifact({
    db,
    artifact: {
      artifactId: planId,
      treeId,
      kind: 'plan',
      ownerAgentId: brandId<AgentId>({ value: 'agent-planner' }),
      ownerDelegationId: brandId<AutoDelegationId>({ value: 'delegation-1' }),
      ownerRole: 'planner',
      nowMs: AUTO_SEED_NOW,
    },
  });
  return db;
};

describe('auto artifacts', () => {
  it('registers an artifact once and starts it as needing approval', async () => {
    const db = await world();
    const again = await registerAutoArtifact({
      db,
      artifact: {
        artifactId: planId,
        treeId,
        kind: 'plan',
        ownerAgentId: brandId<AgentId>({ value: 'agent-planner' }),
        ownerDelegationId: brandId<AutoDelegationId>({ value: 'delegation-2' }),
        ownerRole: 'planner',
        nowMs: AUTO_SEED_NOW,
      },
    });
    expect(again.isCreated).toBe(false);
    expect(again.artifact).toMatchObject({
      approvalState: 'needs_approval',
      approvedRevision: null,
      openReviseDelegationId: null,
      ownerDelegationId: 'delegation-1',
    });
    expect(await listAutoArtifacts({ db, treeId })).toHaveLength(1);
  });

  it('approves the revision it was shown and nothing else', async () => {
    const db = await world();
    expect(await approveAutoArtifact({ db, artifactId: planId, expectedRevision: 2 })).toEqual({
      kind: 'stale_revision',
      revision: 1,
    });
    expect(await approveAutoArtifact({ db, artifactId: planId, expectedRevision: 1 })).toEqual({
      kind: 'approved',
      revision: 1,
      stoppedRevise: null,
    });
    expect(await getAutoArtifact({ db, artifactId: planId })).toMatchObject({
      approvalState: 'approved',
      approvedRevision: 1,
    });
  });

  type ReviseParams = {
    readonly state: 'awaiting_confirm' | 'running';
  };

  const openRevise = async ({ state }: ReviseParams) => {
    const db = await world();
    await db.transaction({
      statements: [
        insertAutoDelegationStatement({
          delegation: {
            id: brandId<AutoDelegationId>({ value: 'delegation-9' }),
            treeId,
            generation: 1,
            requestId: brandId<AutoRequestId>({ value: 'request-9' }),
            requestHash: 'hash-9',
            batchId: brandId<AutoBatchId>({ value: 'batch-9' }),
            slot: 0,
            childAgentId: brandId<AgentId>({ value: 'agent-planner' }),
            firstAttemptId: brandId<AutoAttemptId>({ value: 'attempt-9' }),
            role: 'planner',
            request: { task: 'republish identical' },
            target: {},
            routing: {},
            state: state === 'running' ? 'accepted' : state,
            retryOf: null,
            reviseOf: planId,
            baseRevision: 1,
            isAdopted: false,
            spawnedByRunId: null,
            deadlineAt: AUTO_SEED_NOW + 1_800_000,
            nowMs: AUTO_SEED_NOW,
          },
        }),
      ],
    });
    await db.execute("UPDATE auto_delegations SET state = ? WHERE id = 'delegation-9'", [state]);
    await db.execute(
      "UPDATE auto_artifacts SET approval_state = 'revising', open_revise_delegation_id = 'delegation-9' WHERE artifact_id = ?",
      [planId],
    );
    return db;
  };

  it('approves the latest version while a revise waits for its confirm, and settles that revise', async () => {
    const db = await openRevise({ state: 'awaiting_confirm' });

    const outcome = await approveAutoArtifact({ db, artifactId: planId, expectedRevision: 1 });

    expect(outcome).toMatchObject({
      kind: 'approved',
      revision: 1,
      stoppedRevise: { delegationId: 'delegation-9', isRunning: false },
    });
    expect(await getAutoArtifact({ db, artifactId: planId })).toMatchObject({
      approvalState: 'approved',
      approvedRevision: 1,
      openReviseDelegationId: null,
    });
    expect(
      await getAutoDelegation({
        db,
        delegationId: brandId<AutoDelegationId>({ value: 'delegation-9' }),
      }),
    ).toMatchObject({
      state: 'settled',
      outcome: 'stopped',
    });
  });

  it('approves the latest version while a revise runs, and marks that revise as stopping', async () => {
    const db = await openRevise({ state: 'running' });

    const outcome = await approveAutoArtifact({ db, artifactId: planId, expectedRevision: 1 });

    expect(outcome).toMatchObject({
      kind: 'approved',
      stoppedRevise: { delegationId: 'delegation-9', isRunning: true },
    });
    expect(
      await getAutoDelegation({
        db,
        delegationId: brandId<AutoDelegationId>({ value: 'delegation-9' }),
      }),
    ).toMatchObject({
      state: 'running',
      isStopping: true,
    });
    expect(await getAutoArtifact({ db, artifactId: planId })).toMatchObject({
      approvalState: 'approved',
      openReviseDelegationId: null,
    });
  });

  it('re-reads a revise that started between the read and the write, and stops it as running', async () => {
    const db = await openRevise({ state: 'awaiting_confirm' });
    let isFlipped = false;
    const racing = {
      ...db,
      select: async <T>(sql: string, params?: ReadonlyArray<unknown>) => {
        const rows = await db.select<T>(sql, params);
        if (!isFlipped && sql.includes('FROM auto_delegations WHERE id')) {
          isFlipped = true;
          await db.execute(
            "UPDATE auto_delegations SET state = 'running' WHERE id = 'delegation-9'",
          );
        }
        return rows;
      },
    };

    const outcome = await approveAutoArtifact({
      db: racing,
      artifactId: planId,
      expectedRevision: 1,
    });

    expect(outcome).toMatchObject({
      kind: 'approved',
      stoppedRevise: { delegationId: 'delegation-9', isRunning: true },
    });
    expect(
      await getAutoDelegation({
        db,
        delegationId: brandId<AutoDelegationId>({ value: 'delegation-9' }),
      }),
    ).toMatchObject({ state: 'running', isStopping: true });
  });

  it('refuses an older version even while a revise is open, and keeps the revise', async () => {
    const db = await openRevise({ state: 'running' });
    await writeArtifactRevision({
      db,
      artifactId: planId,
      expectedRevision: 1,
      author: 'agent',
      ask: null,
      sourceTurnId: null,
      title: 'Plan v2',
      sourceText: '# Plan v2',
      metadata: {},
      nowMs: AUTO_SEED_NOW + 10,
    });

    const outcome = await approveAutoArtifact({ db, artifactId: planId, expectedRevision: 1 });

    expect(outcome).toEqual({ kind: 'stale_revision', revision: 2 });
    expect(await getAutoArtifact({ db, artifactId: planId })).toMatchObject({
      openReviseDelegationId: 'delegation-9',
    });
  });

  it('writes nothing when the same revision is approved again', async () => {
    const db = await world();
    await approveAutoArtifact({ db, artifactId: planId, expectedRevision: 1 });
    const before = await getAutoArtifact({ db, artifactId: planId });

    const again = await approveAutoArtifact({ db, artifactId: planId, expectedRevision: 1 });

    expect(again).toEqual({ kind: 'already_approved', revision: 1 });
    expect(await getAutoArtifact({ db, artifactId: planId })).toEqual(before);
  });

  it('refuses to approve after a discard and for an unknown artifact', async () => {
    const db = await world();
    await setArtifactStatus({ db, artifactId: planId, status: 'discarded', kind: 'plan' });
    expect(await approveAutoArtifact({ db, artifactId: planId, expectedRevision: 1 })).toEqual({
      kind: 'discarded',
      revision: 1,
    });
    expect(
      await approveAutoArtifact({
        db,
        artifactId: brandId<ArtifactId>({ value: 'nope' }),
        expectedRevision: 1,
      }),
    ).toEqual({ kind: 'unknown' });
  });

  it('records which attempt wrote which revision, once per attempt', async () => {
    const db = await world();
    const written = await writeArtifactRevision({
      db,
      artifactId: planId,
      expectedRevision: 1,
      author: 'agent',
      ask: 'make step two smaller',
      title: 'Plan for notify-relay',
      sourceText: '# Plan v2\n',
      metadata: {},
      nowMs: AUTO_SEED_NOW + 1,
    });
    expect(written).toEqual({ kind: 'saved', revision: 2 });
    const version = insertAutoArtifactVersionStatement({
      artifactId: planId,
      delegationId: brandId<AutoDelegationId>({ value: 'delegation-3' }),
      attemptId: brandId<AutoAttemptId>({ value: 'attempt-3' }),
      baseRevision: 1,
      contentHash: 'hash-v2',
      nowMs: AUTO_SEED_NOW + 1,
    });
    expect((await db.transaction({ statements: [version] })).status).toBe('committed');
    await expect(db.transaction({ statements: [version] })).rejects.toThrow();
    expect(await listAutoArtifactVersions({ db, artifactId: planId })).toEqual([
      expect.objectContaining({ revision: 2, attemptId: 'attempt-3', baseRevision: 1 }),
    ]);
  });

  it('returns the artifact to needs_approval when its revise finishes, only for that revise', async () => {
    const db = await world();
    await db.execute(
      "UPDATE auto_artifacts SET approval_state = 'revising', open_revise_delegation_id = 'delegation-9' WHERE artifact_id = ?",
      [planId],
    );
    const other = finishAutoArtifactReviseStatement({
      artifactId: planId,
      delegationId: brandId<AutoDelegationId>({ value: 'delegation-8' }),
      abortCode: 'finish',
    });
    expect((await db.transaction({ statements: [other] })).status).toBe('aborted');
    const own = finishAutoArtifactReviseStatement({
      artifactId: planId,
      delegationId: brandId<AutoDelegationId>({ value: 'delegation-9' }),
      abortCode: 'finish',
    });
    expect((await db.transaction({ statements: [own] })).status).toBe('committed');
    expect(await getAutoArtifact({ db, artifactId: planId })).toMatchObject({
      approvalState: 'needs_approval',
      openReviseDelegationId: null,
    });
  });
});
