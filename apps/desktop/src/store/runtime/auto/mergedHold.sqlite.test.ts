import { describe, expect, it } from 'vitest';
import { getAutoOutbox, listAutoOutbox } from '@goodboy/db';
import { brandId, type AutoOutboxId } from '@goodboy/types';
import { LEDGER_MOUNT, NOTIFY_MOUNT } from './testing/fakePorts';
import { makeRuntimeWorld, type RuntimeWorld } from './testing/runtimeWorld';

const MERGED = {
  number: 421,
  url: 'https://github.com/harborline/ledger-core/pull/421',
  state: 'merged',
  checks: null,
} as const;

const OPEN = { ...MERGED, state: 'open' } as const;

const worldOf = async (): Promise<RuntimeWorld> => {
  const world = await makeRuntimeWorld({ capUsd: 10 });
  world.state.ports.setMounts([LEDGER_MOUNT]);
  return world;
};

const say = (world: RuntimeWorld, text: string) =>
  world.runtime.say({ treeId: world.treeId, text });

const rowOf = (world: RuntimeWorld, rowId: string) =>
  getAutoOutbox({ db: world.state.world.db, outboxId: brandId<AutoOutboxId>({ value: rowId }) });

describe('a message to a Lead whose branch is merged', () => {
  it('is held before any agent starts', async () => {
    const world = await worldOf();
    world.state.ports.setKnownPullRequest(LEDGER_MOUNT.id, MERGED);

    const outcome = await say(world, 'also add the csv header');
    await world.runtime.settled();

    expect(outcome).toMatchObject({ kind: 'queued', isHeld: true });
    const row = await rowOf(world, outcome.kind === 'queued' ? outcome.rowId : '');
    expect(row).toMatchObject({ state: 'dropped', droppedReason: 'branch_merged' });
    expect(world.state.ports.autoTurns).toHaveLength(0);
  });

  it('is held when the pull request was closed without a merge', async () => {
    const world = await worldOf();
    world.state.ports.setKnownPullRequest(LEDGER_MOUNT.id, { ...MERGED, state: 'closed' });

    expect(await say(world, 'keep going')).toMatchObject({ isHeld: true });
  });

  it('is not held while the pull request is open', async () => {
    const world = await worldOf();
    world.state.ports.setKnownPullRequest(LEDGER_MOUNT.id, OPEN);

    const outcome = await say(world, 'also add the csv header');

    expect(outcome).toMatchObject({ kind: 'queued' });
    expect(outcome).not.toHaveProperty('isHeld');
    await world.runtime.settled();
    expect(world.state.ports.autoTurns).toHaveLength(1);
  });

  it('is not held when the branch has no pull request', async () => {
    const world = await worldOf();

    expect(await say(world, 'also add the csv header')).not.toHaveProperty('isHeld');
  });

  it('is not held while another branch of the task is still live', async () => {
    const world = await makeRuntimeWorld({ capUsd: 10 });
    world.state.ports.setMounts([LEDGER_MOUNT, NOTIFY_MOUNT]);
    world.state.ports.setKnownPullRequest(LEDGER_MOUNT.id, MERGED);

    expect(await say(world, 'also add the csv header')).not.toHaveProperty('isHeld');
  });

  it('is never held for a note the app writes for the user', async () => {
    const world = await worldOf();
    world.state.ports.setKnownPullRequest(LEDGER_MOUNT.id, MERGED);

    const outcome = await world.runtime.say({
      treeId: world.treeId,
      text: 'Go on.',
      origin: 'continue',
    });

    expect(outcome).not.toHaveProperty('isHeld');
  });

  it('goes to the Lead once on Continue here, and the next message is not held again', async () => {
    const world = await worldOf();
    world.state.ports.setKnownPullRequest(LEDGER_MOUNT.id, MERGED);
    const held = await say(world, 'also add the csv header');
    const rowId = held.kind === 'queued' ? held.rowId : '';

    await world.runtime.sendNow({ treeId: world.treeId, rowId });
    await world.runtime.sendNow({ treeId: world.treeId, rowId });
    await world.runtime.settled();

    expect(world.state.ports.autoTurns).toHaveLength(1);
    expect(world.state.ports.autoTurns[0]?.text).toContain('also add the csv header');
    expect(await rowOf(world, rowId)).toMatchObject({ droppedReason: null });
    const next = await say(world, 'and a footer');
    expect(next).not.toHaveProperty('isHeld');
  });

  it('is withdrawn by Start a new Lead and never reaches this Lead', async () => {
    const world = await worldOf();
    world.state.ports.setKnownPullRequest(LEDGER_MOUNT.id, MERGED);
    const held = await say(world, 'start the audit export');
    const rowId = held.kind === 'queued' ? held.rowId : '';

    const outcome = await world.runtime.withdraw({ treeId: world.treeId, rowId });
    await world.runtime.sendNow({ treeId: world.treeId, rowId });
    await world.runtime.settled();

    expect(outcome).toEqual({ kind: 'withdrawn' });
    expect(world.state.ports.autoTurns).toHaveLength(0);
    const rows = await listAutoOutbox({ db: world.state.world.db, treeId: world.treeId });
    expect(rows.filter((row) => row.kind === 'user' && row.state === 'pending')).toHaveLength(0);
  });

  it('stays held across a restart of the app', async () => {
    const world = await worldOf();
    world.state.ports.setKnownPullRequest(LEDGER_MOUNT.id, MERGED);
    const held = await say(world, 'also add the csv header');
    const rowId = held.kind === 'queued' ? held.rowId : '';

    await world.runtime.recoverAll();
    await world.runtime.drive(world.treeId);
    await world.runtime.settled();

    expect(await rowOf(world, rowId)).toMatchObject({
      state: 'dropped',
      droppedReason: 'branch_merged',
    });
    expect(world.state.ports.autoTurns).toHaveLength(0);
  });

  it('releases every held message of the generation on Continue here, oldest first', async () => {
    const world = await worldOf();
    world.state.ports.setKnownPullRequest(LEDGER_MOUNT.id, MERGED);
    const first = await say(world, 'also add the csv header');
    world.state.world.clock.advance({ ms: 1000 });
    const second = await say(world, 'and a footer');
    const firstId = first.kind === 'queued' ? first.rowId : '';
    const secondId = second.kind === 'queued' ? second.rowId : '';

    await world.runtime.sendNow({ treeId: world.treeId, rowId: firstId });
    await world.runtime.settled();

    expect(await rowOf(world, secondId)).toMatchObject({ droppedReason: null });
    expect(world.state.ports.autoTurns).toHaveLength(1);
    const text = world.state.ports.autoTurns[0]?.text ?? '';
    expect(text.indexOf('and a footer')).toBeGreaterThan(text.indexOf('also add the csv header'));
  });
});
