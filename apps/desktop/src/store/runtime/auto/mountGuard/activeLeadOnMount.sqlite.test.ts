import { describe, expect, it } from 'vitest';
import { listAutoDelegations } from '@goodboy/db';
import { AUTO_SEED_ROOT, AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import { brandId, type AgentId } from '@goodboy/types';
import { startAutoTrees } from '../startAutoTrees';
import {
  autoDelegates,
  autoTurnEnds,
  childTurnEnds,
  makeRuntimeWorld,
  restartedWorld,
  userSays,
  type RuntimeWorld,
} from '../testing/runtimeWorld';
import { activeLeadOnMount, mountsOfLeadOf } from './activeLeadOnMount';

const SECOND_LEAD = brandId<AgentId>({ value: 'agent-auto-second' });
const LEDGER = 'mount-ledger-core';
const SCOUT_AGENT = 'id-2';
const SCOUT = {
  role: 'scout',
  task: 'Find the callers of the ledger export.',
  reason: 'Reading code is the work of a scout.',
};
const SCOUT_DONE = `Found three callers.\n<<step-done id="${SCOUT_AGENT}">>`;

const worldOf = async (): Promise<RuntimeWorld> => {
  const world = await makeRuntimeWorld({ capUsd: 10, agentIds: [SCOUT_AGENT, SECOND_LEAD] });
  await world.state.world.db.execute("UPDATE agents SET kind = 'auto' WHERE id = ?", [SECOND_LEAD]);
  await world.state.world.db.execute('UPDATE agents SET mount_id = ? WHERE id IN (?, ?)', [
    LEDGER,
    AUTO_SEED_ROOT,
    SECOND_LEAD,
  ]);
  return world;
};

const busyOf = (world: RuntimeWorld) =>
  activeLeadOnMount({
    db: world.state.world.db,
    sessionId: AUTO_SEED_SESSION,
    agentId: SECOND_LEAD,
  });

const treesStartedOf = (world: RuntimeWorld) =>
  startAutoTrees({
    ctx: world.runtime.ctx,
    sessionCapUsd: () => 5,
    workspaceLimitUsd: async () => null,
  });

const secondTreeOf = async (world: RuntimeWorld) => {
  const rows = await world.state.world.db.select<{ readonly id: string }>(
    'SELECT id FROM auto_trees WHERE root_agent_id = ?',
    [SECOND_LEAD],
  );
  return rows.length;
};

describe('one Lead at a time on a folder', () => {
  it('lets a second Lead start while the first one has nothing running', async () => {
    const world = await worldOf();

    expect(await busyOf(world)).toBeNull();
    expect(await treesStartedOf(world)).toBe(1);
    expect(await secondTreeOf(world)).toBe(1);
  });

  it('refuses a second tree while the first Lead answers, and starts it once the first rests', async () => {
    const world = await worldOf();
    await userSays({ world, id: 'outbox-user-1', text: 'find the ledger export callers' });

    expect(await busyOf(world)).toMatchObject({ rootAgentId: AUTO_SEED_ROOT });
    expect(await treesStartedOf(world)).toBe(0);
    expect(await secondTreeOf(world)).toBe(0);

    await autoTurnEnds({ world });

    expect(await busyOf(world)).toBeNull();
    expect(await treesStartedOf(world)).toBe(1);
    expect(await secondTreeOf(world)).toBe(1);
  });

  it('keeps refusing while a child of the first Lead works, and releases when it settles', async () => {
    const world = await worldOf();
    await userSays({ world, id: 'outbox-user-1', text: 'find the ledger export callers' });
    await autoDelegates({ world, spec: [SCOUT] });
    await autoTurnEnds({ world });

    expect(await busyOf(world)).toMatchObject({ rootAgentId: AUTO_SEED_ROOT });

    await childTurnEnds({ world, index: 0, text: SCOUT_DONE });
    await autoTurnEnds({ world, text: 'The scout found three callers.' });

    expect(await busyOf(world)).toBeNull();
    const [delegation] = await listAutoDelegations({
      db: world.state.world.db,
      treeId: world.treeId,
    });
    expect(delegation?.state).toBe('settled');
  });

  it('keeps refusing while a child still works, even when the first tree is blocked or stopping', async () => {
    const world = await worldOf();
    await userSays({ world, id: 'outbox-user-1', text: 'find the ledger export callers' });
    await autoDelegates({ world, spec: [SCOUT] });
    await autoTurnEnds({ world });

    for (const phase of ['blocked', 'stopping']) {
      await world.state.world.db.execute('UPDATE auto_trees SET phase = ?', [phase]);

      expect(await busyOf(world)).toMatchObject({ rootAgentId: AUTO_SEED_ROOT });
    }

    await world.state.world.db.execute("UPDATE auto_delegations SET state = 'paused'");

    expect(await busyOf(world)).toBeNull();
  });

  it('releases when the first tree is stopped', async () => {
    const world = await worldOf();
    await userSays({ world, id: 'outbox-user-1', text: 'find the ledger export callers' });
    expect(await busyOf(world)).not.toBeNull();

    await world.runtime.stop(world.treeId);

    expect(await busyOf(world)).toBeNull();
  });

  it('holds through a crash while the recovered Lead answers, and releases when it rests', async () => {
    const world = await worldOf();
    await userSays({ world, id: 'outbox-user-1', text: 'find the ledger export callers' });
    expect(await busyOf(world)).not.toBeNull();

    const restarted = restartedWorld({ world });
    restarted.state.ports.liveRuns.clear();
    await restarted.runtime.recover(world.treeId);
    await restarted.runtime.settled();

    expect(await busyOf(restarted)).toMatchObject({ rootAgentId: AUTO_SEED_ROOT });

    await autoTurnEnds({ world: restarted });

    expect(await busyOf(restarted)).toBeNull();
  });

  it('does not refuse a Lead that only talked while another Lead works on a folder', async () => {
    const world = await worldOf();
    await world.state.world.db.execute('UPDATE agents SET mount_id = NULL WHERE id = ?', [
      SECOND_LEAD,
    ]);
    await userSays({ world, id: 'outbox-user-1', text: 'find the ledger export callers' });
    await autoDelegates({ world, spec: [SCOUT] });
    await autoTurnEnds({ world });

    expect(
      await mountsOfLeadOf({
        db: world.state.world.db,
        sessionId: AUTO_SEED_SESSION,
        agentId: SECOND_LEAD,
      }),
    ).toEqual([]);
    expect(await busyOf(world)).toBeNull();
    expect(await treesStartedOf(world)).toBe(1);
  });

  it('does not refuse a Lead on another folder of the session', async () => {
    const world = await worldOf();
    await world.state.world.db.execute(
      'INSERT INTO session_worktrees (id, session_id, branch, created_at) VALUES (?, ?, ?, 1)',
      ['mount-notify-relay', AUTO_SEED_SESSION, 'hl/digest'],
    );
    await world.state.world.db.execute('UPDATE agents SET mount_id = ? WHERE id = ?', [
      'mount-notify-relay',
      SECOND_LEAD,
    ]);
    await userSays({ world, id: 'outbox-user-1', text: 'find the ledger export callers' });
    await autoDelegates({ world, spec: [SCOUT] });
    await autoTurnEnds({ world });

    expect(await busyOf(world)).toBeNull();
  });

  it('asks for the folders its own tree works on, so the refusal still covers them', async () => {
    const world = await worldOf();
    await world.state.world.db.execute('UPDATE agents SET mount_id = NULL WHERE id = ?', [
      SECOND_LEAD,
    ]);
    await userSays({ world, id: 'outbox-user-1', text: 'find the ledger export callers' });
    await autoDelegates({ world, spec: [SCOUT] });
    await autoTurnEnds({ world });

    expect(
      await mountsOfLeadOf({
        db: world.state.world.db,
        sessionId: AUTO_SEED_SESSION,
        agentId: AUTO_SEED_ROOT,
      }),
    ).toEqual([LEDGER]);
  });
});
