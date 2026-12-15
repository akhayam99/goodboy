import { describe, expect, it } from 'vitest';
import {
  AUTO_ADMISSION_TREE_ABORT,
  autoAdmissionTreeStatement,
  getAutoTree,
  listAutoDelegations,
  listAutoReservations,
  readAutoTreeSpend,
} from '@goodboy/db';
import { AUTO_SEED_ROOT } from '@goodboy/db/test-helpers/auto-seeds';
import { resolveRequestReplay } from './admit';
import {
  batchInput,
  childInput,
  makeAutoWorld,
  secondScheduler,
  startNewTurn,
  WORLD_NOW,
  WORLD_RUN,
  WORLD_TREE,
} from './testing/autoWorld';

const rowCounts = async ({
  world,
}: {
  readonly world: Awaited<ReturnType<typeof makeAutoWorld>>;
}) => ({
  delegations: (await listAutoDelegations({ db: world.db, treeId: WORLD_TREE })).length,
  reservations: (await listAutoReservations({ db: world.db, treeId: WORLD_TREE })).length,
});

describe('atomic admission', () => {
  it('accepts a batch in one step: delegations, reservations and the tree move together', async () => {
    const world = await makeAutoWorld();
    const outcome = await world.scheduler.admit(
      batchInput({
        children: [childInput({ key: 'a' }), childInput({ key: 'b', role: 'planner' })],
      }),
    );
    expect(outcome.kind).toBe('accepted');
    expect(outcome.kind === 'accepted' ? outcome.receipt.delegations : []).toEqual([
      expect.objectContaining({
        delegationId: 'delegation-a',
        childAgentId: 'agent-a',
        attemptId: 'attempt-a',
        state: 'accepted',
      }),
      expect.objectContaining({
        delegationId: 'delegation-b',
        childAgentId: 'agent-b',
        attemptId: 'attempt-b',
        state: 'accepted',
      }),
    ]);
    const tree = await getAutoTree({ db: world.db, treeId: WORLD_TREE });
    expect(tree).toMatchObject({
      phase: 'delegating',
      isYieldRequested: true,
      delegationsUsed: 2,
      attemptsUsed: 2,
      phaseRev: 2,
    });
    const rows = await listAutoDelegations({ db: world.db, treeId: WORLD_TREE });
    expect(
      rows.map((row) => [row.slot, row.childAgentId, row.role, row.state, row.batchId]),
    ).toEqual([
      [0, 'agent-a', 'scout', 'accepted', 'batch-request-1'],
      [1, 'agent-b', 'planner', 'accepted', 'batch-request-1'],
    ]);
    expect(rows.map((row) => row.spawnedByRunId)).toEqual([WORLD_RUN, WORLD_RUN]);
    expect(rows[0]?.request).toMatchObject({
      capture: { mode: 'new' },
      task: 'look into a in ledger-core',
    });
    expect(rows[0]?.target).toEqual({ mountId: 'mount-ledger-core', revision: 'abc123' });
    expect(await readAutoTreeSpend({ db: world.db, treeId: WORLD_TREE })).toMatchObject({
      reservedUsd: 0,
      settledUsd: 0,
      remainingUsd: 5,
    });
    const reservations = await listAutoReservations({ db: world.db, treeId: WORLD_TREE });
    expect(reservations.map((row) => row.reservedUsd)).toEqual([0, 0]);
  });

  it('answers the same receipt to the same request id and refuses the same id with other content', async () => {
    const world = await makeAutoWorld();
    const first = await world.scheduler.admit(batchInput({ children: [childInput({ key: 'a' })] }));
    const again = await world.scheduler.admit(batchInput({ children: [childInput({ key: 'a' })] }));
    expect(again.kind).toBe('replayed');
    expect(again.kind === 'replayed' && first.kind === 'accepted' ? again.receipt : null).toEqual(
      first.kind === 'accepted' ? first.receipt : undefined,
    );
    const other = await world.scheduler.admit(
      batchInput({ requestHash: 'hash-other', children: [childInput({ key: 'a' })] }),
    );
    expect(other).toMatchObject({ kind: 'refused', code: 'request_conflict' });
    expect(await rowCounts({ world })).toEqual({ delegations: 1, reservations: 1 });
  });

  it('finds the admission of a reused request id under its derived id, so a duplicate settle replays', async () => {
    const world = await makeAutoWorld();
    await world.scheduler.admit(batchInput({ children: [childInput({ key: 'a' })] }));
    const asked = {
      db: world.db,
      treeId: WORLD_TREE,
      requestIdText: 'request-1',
      requestHash: 'hash-other-spec',
    };
    const first = await resolveRequestReplay({ ...asked, canDerive: true });
    expect(first.requestId).toBe('request-1-hash-oth');
    expect(first.replay).toBeNull();
    const tree = await getAutoTree({ db: world.db, treeId: WORLD_TREE });
    await startNewTurn({
      world,
      expectedPhaseRev: tree?.phaseRev ?? 0,
      from: ['delegating'],
    });
    const second = await world.scheduler.admit(
      batchInput({
        requestId: first.requestId,
        requestHash: asked.requestHash,
        children: [childInput({ key: 'b' })],
      }),
    );
    expect(second.kind).toBe('accepted');
    const again = await resolveRequestReplay({ ...asked, canDerive: true });
    expect(again.requestId).toBe(first.requestId);
    expect(again.replay?.kind).toBe('replayed');
    const proposal = await resolveRequestReplay({ ...asked, canDerive: false });
    expect(proposal.replay).toMatchObject({ kind: 'refused', code: 'request_conflict' });
  });

  it('writes nothing for a refused batch', async () => {
    const world = await makeAutoWorld({ capUsd: 0 });
    const outcome = await world.scheduler.admit(
      batchInput({
        children: ['a', 'b', 'c'].map((key) => childInput({ key })),
      }),
    );
    expect(outcome).toMatchObject({ kind: 'refused', code: 'budget' });
    expect(await rowCounts({ world })).toEqual({ delegations: 0, reservations: 0 });
    const tree = await getAutoTree({ db: world.db, treeId: WORLD_TREE });
    expect(tree).toMatchObject({
      phase: 'deciding',
      isYieldRequested: false,
      delegationsUsed: 0,
      attemptsUsed: 0,
    });
  });

  it('admits the whole batch after a raise, in the same turn, holding nothing for it', async () => {
    const world = await makeAutoWorld({ capUsd: 0 });
    const children = ['a', 'b', 'c'].map((key) => childInput({ key, role: 'implementer' }));
    const refused = await world.scheduler.admit(batchInput({ requestId: 'request-1', children }));
    expect(refused).toMatchObject({ kind: 'refused', code: 'budget', perChild: [] });
    await world.db.execute('UPDATE auto_trees SET cap_usd = 1 WHERE id = ?', [WORLD_TREE]);
    const retry = await world.scheduler.admit(batchInput({ requestId: 'request-2', children }));
    expect(retry.kind).toBe('accepted');
    expect(await rowCounts({ world })).toEqual({ delegations: 3, reservations: 3 });
    expect(await readAutoTreeSpend({ db: world.db, treeId: WORLD_TREE })).toMatchObject({
      reservedUsd: 0,
      remainingUsd: 1,
    });
  });

  it('refuses a second delegate call once the first returned its receipt', async () => {
    const world = await makeAutoWorld();
    await world.scheduler.admit(batchInput({ children: [childInput({ key: 'a' })] }));
    const second = await world.scheduler.admit(
      batchInput({ requestId: 'request-2', children: [childInput({ key: 'b' })] }),
    );
    expect(second).toMatchObject({ kind: 'refused', code: 'already_yielded' });
    expect(await rowCounts({ world })).toEqual({ delegations: 1, reservations: 1 });
  });

  it('lets exactly one of several parallel calls through', async () => {
    const world = await makeAutoWorld();
    const keys = ['a', 'b', 'c', 'd'];
    const outcomes = await Promise.all(
      keys.map((key) =>
        world.scheduler.admit(
          batchInput({ requestId: `request-${key}`, children: [childInput({ key })] }),
        ),
      ),
    );
    expect(outcomes.filter((outcome) => outcome.kind === 'accepted')).toHaveLength(1);
    expect(outcomes.filter((outcome) => outcome.kind === 'refused')).toHaveLength(3);
    expect(await rowCounts({ world })).toEqual({ delegations: 1, reservations: 1 });
  });

  it('refuses a window that does not own the tree and writes nothing', async () => {
    const world = await makeAutoWorld();
    const other = secondScheduler({ world });
    const outcome = await other.admit(batchInput({ children: [childInput({ key: 'a' })] }));
    expect(outcome).toMatchObject({ kind: 'refused', code: 'not_owner' });
    expect(await rowCounts({ world })).toEqual({ delegations: 0, reservations: 0 });
    const tree = await getAutoTree({ db: world.db, treeId: WORLD_TREE });
    expect(tree).toMatchObject({ phase: 'deciding' });
  });

  it('hands the tree to the second window once the lease ran out, and refuses the first', async () => {
    const world = await makeAutoWorld();
    const other = secondScheduler({ world });
    world.clock.advance({ ms: 31_000 });
    expect(await other.claim({ treeId: WORLD_TREE })).toBe(true);
    const old = await world.scheduler.admit(batchInput({ children: [childInput({ key: 'a' })] }));
    expect(old).toMatchObject({ kind: 'refused', code: 'not_owner' });
    const next = await other.admit(batchInput({ children: [childInput({ key: 'a' })] }));
    expect(next.kind).toBe('accepted');
  });

  it('admits children past four open ones across turns, and queues them', async () => {
    const world = await makeAutoWorld();
    await world.scheduler.admit(
      batchInput({
        requestId: 'request-1',
        children: ['a', 'b', 'c'].map((key) => childInput({ key })),
      }),
    );
    await world.scheduler.transition({
      treeId: WORLD_TREE,
      expect: { phaseRev: 2, generation: 1, from: ['delegating'] },
      to: 'deciding',
      patch: { isYieldRequested: false, isNewTurn: true },
    });
    const more = await world.scheduler.admit(
      batchInput({
        requestId: 'request-2',
        children: ['d', 'e'].map((key) => childInput({ key })),
      }),
    );
    expect(more.kind).toBe('accepted');
    expect(await rowCounts({ world })).toEqual({ delegations: 5, reservations: 5 });
    const rows = await listAutoDelegations({ db: world.db, treeId: WORLD_TREE });
    expect(rows.map((row) => row.state)).toEqual(Array.from({ length: 5 }, () => 'accepted'));
  });

  it('refuses an old generation, a stop in progress and another run', async () => {
    const world = await makeAutoWorld();
    const old = await world.scheduler.admit(
      batchInput({ generation: 2, children: [childInput({ key: 'a' })] }),
    );
    expect(old).toMatchObject({ kind: 'refused', code: 'generation_changed' });
    const wrongRun = await world.scheduler.admit(
      batchInput({ runId: 'run-other', children: [childInput({ key: 'a' })] }),
    );
    expect(wrongRun).toMatchObject({ kind: 'refused', code: 'not_deciding' });
    await world.db.execute("UPDATE auto_trees SET stop_state = 'requested' WHERE id = ?", [
      WORLD_TREE,
    ]);
    const stopped = await world.scheduler.admit(
      batchInput({ children: [childInput({ key: 'a' })] }),
    );
    expect(stopped).toMatchObject({ kind: 'refused', code: 'tree_stopped' });
  });

  describe('the sql guard holds on its own, whatever the snapshot said', () => {
    const statement = async ({
      capUsd,
      count,
    }: {
      readonly capUsd: number;
      readonly count: number;
    }) => {
      const world = await makeAutoWorld({ capUsd });
      const guard = autoAdmissionTreeStatement({
        treeId: WORLD_TREE,
        rootAgentId: AUTO_SEED_ROOT,
        ownerId: 'window-a',
        nowMs: WORLD_NOW,
        generation: 1,
        runId: WORLD_RUN,
        count,
      });
      return world.db.transaction({ statements: [guard] });
    };

    it('commits while the limit has money left, whatever the batch size', async () => {
      expect((await statement({ capUsd: 0.01, count: 4 })).status).toBe('committed');
      expect((await statement({ capUsd: 5, count: 9 })).status).toBe('committed');
    });

    it('aborts when nothing is left under the limit', async () => {
      expect(await statement({ capUsd: 0, count: 1 })).toMatchObject({
        status: 'aborted',
        abortCode: AUTO_ADMISSION_TREE_ABORT,
      });
    });
  });

  it('keeps admitting past the old counts of delegations and runs while the spend cap covers it', async () => {
    const world = await makeAutoWorld();
    await world.db.execute(
      'UPDATE auto_trees SET delegations_used = 12, attempts_used = 20, grants = 3 WHERE id = ?',
      [WORLD_TREE],
    );
    const admitted = await world.scheduler.admit(
      batchInput({ children: [childInput({ key: 'a' })] }),
    );
    expect(admitted.kind).toBe('accepted');
    const tree = await getAutoTree({ db: world.db, treeId: WORLD_TREE });
    expect(tree).toMatchObject({ delegationsUsed: 13, attemptsUsed: 21 });
  });

  it('refuses at the spend cap and admits again once the limit is raised', async () => {
    const world = await makeAutoWorld();
    await world.db.execute('UPDATE auto_trees SET cap_usd = 0 WHERE id = ?', [WORLD_TREE]);
    const refused = await world.scheduler.admit(
      batchInput({ children: [childInput({ key: 'a' })] }),
    );
    expect(refused).toMatchObject({ kind: 'refused', code: 'budget' });
    await world.db.execute('UPDATE auto_trees SET cap_usd = 10 WHERE id = ?', [WORLD_TREE]);
    const raised = await world.scheduler.admit(
      batchInput({ requestId: 'request-2', children: [childInput({ key: 'a' })] }),
    );
    expect(raised.kind).toBe('accepted');
  });
});
