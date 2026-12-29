import { describe, expect, it } from 'vitest';
import { listAutoDelegations, listAutoOutbox } from '@goodboy/db';
import { AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import type { AutoLevel } from '@goodboy/core/auto';
import { launchingIds } from '../slots/launchingIds';
import { writeAutoLevel } from '../level/writeAutoLevel';
import { LEDGER_MOUNT } from '../testing/fakePorts';
import {
  autoTurnEndsWithBlock,
  makeRuntimeWorld,
  userSays,
  type RuntimeWorld,
} from '../testing/runtimeWorld';

const BRANCHES = ['export-totals', 'retry-cap', 'audit-log', 'late-fees'];

type WriterParams = {
  readonly branch: string | null;
  readonly role?: string;
};

const writerOf = ({ branch, role = 'implementer' }: WriterParams) => ({
  role,
  task: `change the ${branch ?? 'shared'} code of ledger-core`,
  reason: 'a change',
  area: LEDGER_MOUNT.mountName,
  ...(branch !== null && { branch }),
});

type AskedParams = {
  readonly children: ReadonlyArray<Readonly<Record<string, unknown>>>;
  readonly level?: AutoLevel;
  readonly prepare?: (world: RuntimeWorld) => void;
};

const asked = async ({ children, level = 4, prepare }: AskedParams): Promise<RuntimeWorld> => {
  const world = await makeRuntimeWorld({ capUsd: 40 });
  await writeAutoLevel({
    db: world.state.world.db,
    target: { sessionId: AUTO_SEED_SESSION },
    level,
  });
  prepare?.(world);
  await userSays({ world, id: 'outbox-user-1', text: 'four fixes, each on its own branch' });
  await autoTurnEndsWithBlock({
    world,
    block: { action: 'delegate', requestId: 'request-branches', children },
  });
  return world;
};

const rowsOf = (world: RuntimeWorld) =>
  listAutoDelegations({ db: world.state.world.db, treeId: world.treeId });

const outboxTextOf = async (world: RuntimeWorld): Promise<string> =>
  JSON.stringify(
    (await listAutoOutbox({ db: world.state.world.db, treeId: world.treeId })).map(
      (row) => row.payload,
    ),
  );

describe('writers that name a branch of their own', () => {
  it('get a folder each before they start, and all work at once', async () => {
    const world = await asked({ children: BRANCHES.map((branch) => writerOf({ branch })) });

    const { forkBranchCalls, childTurns } = world.state.ports;
    expect(forkBranchCalls.map((call) => call.branch)).toEqual(BRANCHES);
    expect(childTurns).toHaveLength(4);
    const folders = childTurns.map((turn) => turn.mountTarget.worktreePath);
    expect(new Set(folders).size).toBe(4);
    expect(folders).not.toContain(LEDGER_MOUNT.worktreePath);
    expect(childTurns[0]?.text).toContain('branch ak/export-totals');
    expect(world.errors).toEqual([]);
  });

  it('share the folder of a branch two of them name, one after another', async () => {
    const world = await asked({
      children: [writerOf({ branch: 'retry-cap' }), writerOf({ branch: 'retry-cap' })],
    });

    expect(world.state.ports.forkBranchCalls).toHaveLength(1);
    expect(world.state.ports.childTurns).toHaveLength(1);
    expect((await rowsOf(world)).map((row) => row.state)).toEqual(['running', 'accepted']);
  });

  it('are refused in plain words when new folders ask the user first', async () => {
    const world = await asked({ children: [writerOf({ branch: 'retry-cap' })], level: 2 });

    expect(world.state.ports.forkBranchCalls).toEqual([]);
    expect(await rowsOf(world)).toEqual([]);
    expect(await outboxTextOf(world)).toContain('one after another on the branch that is there');
  });

  it('are refused when another folder holds the branch, with nothing started', async () => {
    const world = await asked({
      children: [writerOf({ branch: 'retry-cap' })],
      prepare: ({ state }) =>
        state.ports.setForkBranchOutcome({ kind: 'held', error: 'checked out at /work/other' }),
    });

    expect(await rowsOf(world)).toEqual([]);
    expect(await outboxTextOf(world)).toContain('Branch retry-cap is open in another folder');
  });

  it('wait for the setup of their folder while the user still reaches the Lead', async () => {
    const gate: { open: (fact: string | null) => void } = { open: () => undefined };
    const setup = new Promise<string | null>((resolve) => {
      gate.open = resolve;
    });
    const world = await makeRuntimeWorld({ capUsd: 40 });
    world.state.ports.setMountWait(setup);
    await userSays({ world, id: 'outbox-user-1', text: 'cap the retries on a new branch' });
    void autoTurnEndsWithBlock({
      world,
      block: {
        action: 'delegate',
        requestId: 'request-branches',
        children: [writerOf({ branch: 'retry-cap' })],
      },
    });
    await expect
      .poll(async () => (await rowsOf(world)).map((row) => row.state))
      .toEqual(['accepted']);
    await expect.poll(() => launchingIds.size).toBe(1);

    void userSays({ world, id: 'outbox-note', text: 'is it running?' });
    await expect.poll(() => world.state.ports.autoTurns.at(-1)?.text).toContain('is it running?');
    expect(world.state.ports.childTurns).toHaveLength(0);

    gate.open('The setup failed: pnpm install, exit code 1.');
    await expect.poll(() => world.state.ports.childTurns.length).toBe(1);
    expect(world.state.ports.childTurns[0]?.text).toContain('The setup failed: pnpm install');
    expect(world.errors).toEqual([]);
  });
});

describe('a run stopped while a new folder is prepared', () => {
  it('starts nothing once the folder is ready', async () => {
    const gate: { open: () => void } = { open: () => undefined };
    const world = await makeRuntimeWorld({ capUsd: 40 });
    world.state.ports.setMountWait(
      new Promise<null>((resolve) => {
        gate.open = () => resolve(null);
      }),
    );
    await userSays({ world, id: 'outbox-user-1', text: 'cap the retries on a new branch' });
    const turn = autoTurnEndsWithBlock({
      world,
      block: {
        action: 'delegate',
        requestId: 'request-branches',
        children: [writerOf({ branch: 'retry-cap' })],
      },
    });
    await expect.poll(() => launchingIds.size).toBe(1);

    await world.runtime.stop(world.treeId);
    gate.open();
    await turn;
    await world.runtime.settled();

    expect(world.state.ports.childTurns).toHaveLength(0);
    expect((await rowsOf(world)).map((row) => row.state)).toEqual(['settled']);
    expect(launchingIds.size).toBe(0);
  });
});

describe('writers that name no branch', () => {
  it('tell the Lead that they share a folder and take turns', async () => {
    const world = await asked({
      children: [writerOf({ branch: null }), writerOf({ branch: null, role: 'tester' })],
    });

    expect(world.state.ports.forkBranchCalls).toEqual([]);
    expect(await outboxTextOf(world)).toContain('child 1, child 2 write in the same folder');
  });

  it('say nothing when only one of them writes', async () => {
    const world = await asked({
      children: [writerOf({ branch: null }), writerOf({ branch: null, role: 'scout' })],
    });

    expect(await outboxTextOf(world)).not.toContain('write in the same folder');
  });
});
