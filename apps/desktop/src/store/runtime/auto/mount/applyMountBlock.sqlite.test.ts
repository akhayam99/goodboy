import { describe, expect, it } from 'vitest';
import { isRefusalPayload, mountNoteOf, type AutoLevel } from '@goodboy/core/auto';
import { getAutoTree, listAutoOutbox } from '@goodboy/db';
import { AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import { writeAutoLevel } from '../level/writeAutoLevel';
import type { MountProjectOutcome } from '../ports';
import {
  autoDelegates,
  autoTurnEnds,
  autoTurnEndsWithBlock,
  makeRuntimeWorld,
  userSays,
  type RuntimeWorld,
} from '../testing/runtimeWorld';

const MOUNT = {
  action: 'mount',
  project: 'ledger-core',
  branch: 'ak/feat-new-explore',
  reason: 'The user asked for a worktree.',
};

type MountTurnParams = {
  readonly level: AutoLevel;
  readonly outcome: MountProjectOutcome;
};

const mountTurn = async ({ level, outcome }: MountTurnParams): Promise<RuntimeWorld> => {
  const world = await makeRuntimeWorld({ capUsd: 10 });
  await writeAutoLevel({
    db: world.state.world.db,
    target: { sessionId: AUTO_SEED_SESSION },
    level,
  });
  world.state.ports.setMountProjectOutcome(outcome);
  await userSays({ world, id: 'outbox-user-1', text: 'create a worktree on ledger-core' });
  await autoTurnEndsWithBlock({ world, block: MOUNT });
  return world;
};

const refusalOf = async (world: RuntimeWorld) => {
  const rows = (await listAutoOutbox({ db: world.state.world.db, treeId: world.treeId })).filter(
    (row) => row.kind === 'refusal',
  );
  const payload = rows[0]?.payload;
  if (!isRefusalPayload(payload)) {
    throw new Error('expected one refusal row');
  }
  return { count: rows.length, payload, mount: mountNoteOf({ value: payload.mount }) };
};

describe('the mount action of the block', () => {
  it('mounts at once at level 4 with the branch the user named and says it is done', async () => {
    const world = await mountTurn({
      level: 4,
      outcome: {
        kind: 'mounted',
        name: 'ledger-core',
        branch: 'ak/feat-new-explore',
      },
    });

    expect(world.state.ports.mountProjectCalls).toEqual([
      {
        sessionId: AUTO_SEED_SESSION,
        name: 'ledger-core',
        branch: 'ak/feat-new-explore',
        reason: MOUNT.reason,
        mode: 'mount',
      },
    ]);
    const refusal = await refusalOf(world);
    expect(refusal.mount).toMatchObject({ state: 'done', branch: 'ak/feat-new-explore' });
    expect(refusal.payload.text).toContain('Mounted ledger-core on branch ak/feat-new-explore');
    expect(world.errors).toEqual([]);
  });

  it('mounts after the plan only when the allowance covers it, else shows the card', async () => {
    const allowed = await mountTurn({
      level: 3,
      outcome: {
        kind: 'mounted',
        name: 'ledger-core',
        branch: 'ak/feat-new-explore',
      },
    });
    const gated = await mountTurn({ level: 3, outcome: { kind: 'ask', name: 'ledger-core' } });

    expect(allowed.state.ports.mountProjectCalls[0]?.mode).toBe('allowance');
    expect((await refusalOf(allowed)).mount?.state).toBe('done');
    expect((await refusalOf(gated)).mount).toMatchObject({ state: 'ask', project: 'ledger-core' });
  });

  it('always shows the card at level 1', async () => {
    const world = await mountTurn({ level: 1, outcome: { kind: 'ask', name: 'ledger-core' } });

    expect(world.state.ports.mountProjectCalls[0]?.mode).toBe('ask');
    const refusal = await refusalOf(world);
    expect(refusal.payload.code).toBe('mount_missing');
    expect(refusal.mount).toMatchObject({ state: 'ask', branch: 'ak/feat-new-explore' });
  });

  it('keeps the card with the reason when the mount fails', async () => {
    const world = await mountTurn({
      level: 4,
      outcome: {
        kind: 'failed',
        name: 'ledger-core',
        error: 'the branch is in use',
      },
    });

    const refusal = await refusalOf(world);
    expect(refusal.mount?.state).toBe('ask');
    expect(refusal.payload.text).toContain('the branch is in use');
  });

  it('falls back to the folder list when the project is unknown', async () => {
    const world = await mountTurn({ level: 4, outcome: { kind: 'unknown' } });

    const refusal = await refusalOf(world);
    expect(refusal.payload.code).toBe('mount_missing');
    expect(refusal.mount).toBeNull();
  });

  it('counts a mounted turn as neither a refusal nor a turn without progress', async () => {
    const world = await mountTurn({
      level: 4,
      outcome: {
        kind: 'mounted',
        name: 'ledger-core',
        branch: 'ak/feat-new-explore',
      },
    });

    const tree = await getAutoTree({ db: world.state.world.db, treeId: world.treeId });
    expect(tree).toMatchObject({ noProgressStreak: 0 });
    expect((await refusalOf(world)).payload.code).toBe('mounted');
  });

  it('tells Auto which folder holds the branch when git cannot open it twice', async () => {
    const world = await mountTurn({
      level: 4,
      outcome: {
        kind: 'held',
        name: 'ledger-core',
        branch: 'ak/feat-new-explore',
        error: 'already checked out at /work/harborline/other',
      },
    });

    const refusal = await refusalOf(world);
    expect(refusal.payload.code).toBe('mount_elsewhere');
    expect(refusal.mount).toBeNull();
    expect(refusal.payload.text).toContain('Branch ak/feat-new-explore of ledger-core is open');
    expect(refusal.payload.text).toContain('already checked out at /work/harborline/other');
  });

  it('opens every branch of one reply, each with a line of its own', async () => {
    const world = await makeRuntimeWorld({ capUsd: 10 });
    await writeAutoLevel({
      db: world.state.world.db,
      target: { sessionId: AUTO_SEED_SESSION },
      level: 5,
    });
    world.state.ports.setMountProjectOutcome({
      kind: 'mounted',
      name: 'ledger-core',
      branch: 'ak/feat-new-explore',
    });
    await userSays({ world, id: 'outbox-user-1', text: 'open three branches of ledger-core' });
    const branches = ['ak/export-totals', 'ak/retry-cap', 'ak/audit-log'];
    await autoTurnEnds({
      world,
      text: branches
        .map((branch) => `<<auto>>${JSON.stringify({ ...MOUNT, branch })}<</auto>>`)
        .join('\n'),
    });

    expect(world.state.ports.mountProjectCalls.map((call) => call.branch)).toEqual(branches);
    expect((await refusalOf(world)).count).toBe(3);
    expect(world.errors).toEqual([]);
  });

  it('writes exactly one row for the turn', async () => {
    const world = await mountTurn({ level: 4, outcome: { kind: 'unknown' } });

    expect((await refusalOf(world)).count).toBe(1);
  });

  it.each([
    [2, 'ask'],
    [3, 'allowance'],
    [4, 'mount'],
  ] as const)('reads Add a project at level %s as the %s mode', async (level, mode) => {
    const world = await makeRuntimeWorld({ capUsd: 10 });
    await writeAutoLevel({
      db: world.state.world.db,
      target: { sessionId: AUTO_SEED_SESSION },
      level,
    });
    world.state.ports.setMountProjectOutcome({ kind: 'ask', name: 'ledger-core' });
    await userSays({ world, id: 'outbox-user-1', text: 'create a worktree on ledger-core' });
    await autoTurnEndsWithBlock({ world, block: MOUNT });

    expect(world.state.ports.mountProjectCalls[0]?.mode).toBe(mode);
  });
});

describe('a writer delegated to a project that is not added', () => {
  it.each([
    [2, 0],
    [3, 1],
  ] as const)('adds nothing for it while the level is %s', async (level, calls) => {
    const world = await makeRuntimeWorld({ capUsd: 10 });
    await writeAutoLevel({
      db: world.state.world.db,
      target: { sessionId: AUTO_SEED_SESSION },
      level,
    });
    await userSays({ world, id: 'outbox-user-1', text: 'fix the retries in payments-api' });
    const outcome = await autoDelegates({
      world,
      spec: {
        children: [
          {
            role: 'implementer',
            task: 'fix the retries in payments-api',
            reason: 'a code change',
            mount: 'payments-api',
          },
        ],
      },
    });

    expect(outcome.isOk).toBe(false);
    expect(world.state.ports.taskFolderCalls).toHaveLength(calls);
    expect(world.state.ports.childTurns).toEqual([]);
  });
});
