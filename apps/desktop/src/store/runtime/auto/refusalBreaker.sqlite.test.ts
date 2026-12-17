// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { getAutoTree } from '@goodboy/db';
import { AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import { readAutoTreeViews } from '../../slices/auto-view/readAutoTreeViews';
import { settleAutoTurn } from './settleAutoTurn';
import { endedTurn } from './testing/deliveryWorld';
import {
  autoTurnEndsWithBlock,
  makeRuntimeWorld,
  userSays,
  type RuntimeWorld,
} from './testing/runtimeWorld';

const UNKNOWN_ROLE = {
  action: 'delegate',
  children: [{ role: 'wizard', task: 'cast it', reason: 'magic' }],
};

const UNKNOWN_MOUNT = {
  action: 'delegate',
  children: [{ role: 'scout', task: 'read it', reason: 'orientation', mount: 'no-such-mount' }],
};

const started = async (): Promise<RuntimeWorld> => {
  const world = await makeRuntimeWorld({ capUsd: 10 });
  await userSays({
    world,
    id: 'outbox-user-1',
    text: 'start an implementer for the ledger export',
  });
  return world;
};

const treeOf = (world: RuntimeWorld) =>
  getAutoTree({ db: world.state.world.db, treeId: world.treeId });

const turnCountOf = (world: RuntimeWorld): number => world.state.ports.autoTurns.length;

const refuse = async ({
  world,
  block,
}: {
  readonly world: RuntimeWorld;
  readonly block: unknown;
}): Promise<void> => {
  await autoTurnEndsWithBlock({ world, block, before: 'I started an implementer for you.' });
  await world.runtime.settled();
};

describe('the loop breaker', () => {
  it('wakes the Lead after one refusal', async () => {
    const world = await started();

    await refuse({ world, block: UNKNOWN_ROLE });

    expect(turnCountOf(world)).toBe(2);
  });

  it('stops after two refusals with different codes and waits for the user', async () => {
    const world = await started();

    await refuse({ world, block: UNKNOWN_ROLE });
    await refuse({ world, block: UNKNOWN_MOUNT });

    expect(turnCountOf(world)).toBe(2);
    expect(await treeOf(world)).toMatchObject({ phase: 'blocked', activeRunId: null });
  });

  it('wakes the Lead again when the user answers, and counts from zero', async () => {
    const world = await started();
    await refuse({ world, block: UNKNOWN_ROLE });
    await refuse({ world, block: UNKNOWN_MOUNT });

    await world.runtime.say({ treeId: world.treeId, text: 'use the scout role' });
    await world.runtime.settled();
    expect(turnCountOf(world)).toBe(3);

    await refuse({ world, block: UNKNOWN_ROLE });
    expect(turnCountOf(world)).toBe(4);
  });

  it('wakes the Lead on Retry and counts from zero', async () => {
    const world = await started();
    await refuse({ world, block: UNKNOWN_ROLE });
    await refuse({ world, block: UNKNOWN_MOUNT });

    await world.runtime.retry(world.treeId);
    await world.runtime.settled();
    expect(turnCountOf(world)).toBe(3);

    await refuse({ world, block: UNKNOWN_ROLE });
    expect(turnCountOf(world)).toBe(4);
  });

  it('drops a late end of an older turn once the card is posted', async () => {
    const world = await started();
    await refuse({ world, block: UNKNOWN_ROLE });
    const older = world.state.ports.autoTurns[0];
    await refuse({ world, block: UNKNOWN_MOUNT });

    const outcome = await settleAutoTurn({
      ctx: world.state.ctx,
      ended: endedTurn({
        runId: older?.runId ?? '',
        deliveryId: older?.deliveryId ?? '',
        generation: older?.generation ?? 1,
      }),
    });

    expect(outcome).toEqual({ kind: 'dropped', reason: 'stale' });
    expect(turnCountOf(world)).toBe(2);
    expect(await treeOf(world)).toMatchObject({ phase: 'blocked' });
  });

  it('lists one plain reason per refused request and clears after Retry', async () => {
    const world = await started();
    await refuse({ world, block: UNKNOWN_ROLE });
    await refuse({ world, block: UNKNOWN_MOUNT });
    const db = world.state.world.db;

    const [blocked] = await readAutoTreeViews({ db, sessionId: AUTO_SEED_SESSION });
    expect(blocked?.breaker?.reasons).toHaveLength(2);

    await world.runtime.retry(world.treeId);
    await world.runtime.settled();
    const [retried] = await readAutoTreeViews({ db, sessionId: AUTO_SEED_SESSION });
    expect(retried?.breaker).toBeNull();
  });
});
