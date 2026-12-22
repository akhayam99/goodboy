import { describe, expect, it } from 'vitest';
import { getAutoTree } from '@goodboy/db';
import { AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import { ORPHAN_TREE_REASON } from './close/closeOrphanTree';
import { makeRuntimeWorld, userSays, type RuntimeWorld } from './testing/runtimeWorld';

const deleteSession = async (world: RuntimeWorld): Promise<void> => {
  const { db } = world.state.world;
  await db.execute('PRAGMA foreign_keys = OFF');
  await db.execute('DELETE FROM sessions WHERE id = ?', [AUTO_SEED_SESSION]);
  await db.execute('PRAGMA foreign_keys = ON');
};

describe('a tree whose session was deleted', () => {
  it('ends closed with a plain reason and no id, and starts no turn', async () => {
    const world = await makeRuntimeWorld({ capUsd: 10 });
    await deleteSession(world);

    await userSays({ world, id: 'outbox-user-1', text: 'add the ledger export' });

    const tree = await getAutoTree({ db: world.state.world.db, treeId: world.treeId });
    expect(tree?.phase).toBe('stopped');
    expect(tree?.blockedReason).toBe(ORPHAN_TREE_REASON);
    expect(tree?.blockedReason).not.toContain(AUTO_SEED_SESSION);
    expect(tree?.blockedReason).not.toMatch(/session not found/i);
    expect(world.state.ports.autoTurns).toHaveLength(0);
  });

  it('is left alone a second time, still closed with the same reason', async () => {
    const world = await makeRuntimeWorld({ capUsd: 10 });
    await deleteSession(world);
    await userSays({ world, id: 'outbox-user-1', text: 'add the ledger export' });

    await userSays({ world, id: 'outbox-user-2', text: 'are you there' });

    const tree = await getAutoTree({ db: world.state.world.db, treeId: world.treeId });
    expect(tree?.phase).toBe('stopped');
    expect(tree?.blockedReason).toBe(ORPHAN_TREE_REASON);
    expect(world.state.ports.autoTurns).toHaveLength(0);
  });
});
