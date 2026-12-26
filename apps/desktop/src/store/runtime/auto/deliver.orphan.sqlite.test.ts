import { describe, expect, it } from 'vitest';
import { getAutoTree, listAutoAgentsWithoutTree, purgeSessionForDelete } from '@goodboy/db';
import { AUTO_SEED_ROOT, AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import { ORPHAN_TREE_REASON } from './close/closeOrphanTree';
import {
  autoDelegates,
  autoTurnEnds,
  makeRuntimeWorld,
  userSays,
  type RuntimeWorld,
} from './testing/runtimeWorld';

type WorldParams = {
  readonly world: RuntimeWorld;
};

const purgeSession = ({ world }: WorldParams): Promise<void> =>
  purgeSessionForDelete({ db: world.state.world.db, id: AUTO_SEED_SESSION });

const removeSessionRow = async ({ world }: WorldParams): Promise<void> => {
  const { db } = world.state.world;
  await db.execute('PRAGMA foreign_keys = OFF');
  await db.execute('DELETE FROM sessions WHERE id = ?', [AUTO_SEED_SESSION]);
  await db.execute('PRAGMA foreign_keys = ON');
};

const treeOf = ({ world }: WorldParams) =>
  getAutoTree({ db: world.state.world.db, treeId: world.treeId });

const TWO_WRITERS = {
  children: [
    { role: 'implementer', task: 'add the export', reason: 'code', mount: 'mount-ledger-core' },
    { role: 'tester', task: 'test the export', reason: 'tests', mount: 'mount-notify-relay' },
  ],
};

const REMOVALS = [
  { how: 'deleted by the person', remove: purgeSession },
  { how: 'dropped with its row', remove: removeSessionRow },
];

describe.each(REMOVALS)('a tree whose session was $how', ({ remove }) => {
  it('ends closed with a plain reason and no id, and starts no turn', async () => {
    const world = await makeRuntimeWorld({ capUsd: 10 });
    await remove({ world });

    await userSays({ world, id: 'outbox-user-1', text: 'add the ledger export' });

    const tree = await treeOf({ world });
    expect(tree?.phase).toBe('stopped');
    expect(tree?.blockedReason).toBe(ORPHAN_TREE_REASON);
    expect(tree?.blockedReason).not.toContain(AUTO_SEED_SESSION);
    expect(tree?.blockedReason).not.toMatch(/session not found/i);
    expect(world.state.ports.autoTurns).toHaveLength(0);
  });

  it('is left alone a second time, still closed with the same reason', async () => {
    const world = await makeRuntimeWorld({ capUsd: 10 });
    await remove({ world });
    await userSays({ world, id: 'outbox-user-1', text: 'add the ledger export' });

    await userSays({ world, id: 'outbox-user-2', text: 'are you there' });

    const tree = await treeOf({ world });
    expect(tree?.phase).toBe('stopped');
    expect(tree?.blockedReason).toBe(ORPHAN_TREE_REASON);
    expect(world.state.ports.autoTurns).toHaveLength(0);
  });
});

describe('a deleted session whose Lead still has work', () => {
  it('starts none of the agents that waited to start', async () => {
    const world = await makeRuntimeWorld({ capUsd: 10 });
    await userSays({ world, id: 'outbox-user-1', text: 'ship the ledger export' });
    await autoDelegates({ world, spec: TWO_WRITERS });
    await purgeSession({ world });

    await autoTurnEnds({ world });

    expect(world.state.ports.childTurns).toHaveLength(0);
    expect(await treeOf({ world })).toMatchObject({
      phase: 'stopped',
      stopState: 'confirmed',
      blockedReason: ORPHAN_TREE_REASON,
    });
  });

  it('cancels the agents at work, and tries again on the next pass while one is still running', async () => {
    const world = await makeRuntimeWorld({ capUsd: 10 });
    await userSays({ world, id: 'outbox-user-1', text: 'ship the ledger export' });
    await autoDelegates({ world, spec: TWO_WRITERS });
    await autoTurnEnds({ world });
    expect(world.state.ports.childTurns).toHaveLength(2);
    await purgeSession({ world });
    world.state.ports.setCancelOutcome({ outcome: 'still_running' });

    await world.runtime.drive(world.treeId);

    expect(world.state.ports.cancels).toHaveLength(2);
    expect(await treeOf({ world })).toMatchObject({ phase: 'stopping' });

    world.state.ports.setCancelOutcome({ outcome: 'exited' });
    await world.runtime.drive(world.treeId);

    expect(await treeOf({ world })).toMatchObject({
      phase: 'stopped',
      stopState: 'confirmed',
      blockedReason: ORPHAN_TREE_REASON,
    });
  });

  it('gives no tree to a Lead agent of a deleted session', async () => {
    const world = await makeRuntimeWorld({ capUsd: 10 });
    const { db } = world.state.world;
    await db.execute('DELETE FROM auto_trees');
    await db.execute("UPDATE agents SET kind = 'auto' WHERE id = ?", [AUTO_SEED_ROOT]);
    expect(await listAutoAgentsWithoutTree({ db })).toHaveLength(1);

    await purgeSession({ world });

    expect(await listAutoAgentsWithoutTree({ db })).toEqual([]);
  });
});
