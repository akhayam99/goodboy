import { describe, expect, it } from 'vitest';
import { AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import { LEDGER_MOUNT } from '../../runtime/auto/testing/fakePorts';
import { makeRuntimeWorld, type RuntimeWorld } from '../../runtime/auto/testing/runtimeWorld';
import { autoTreeWordOf } from '../../../features/auto/autoTreeWordOf';
import { autoGlanceOf } from '../../../features/auto/glance/autoGlanceOf';
import { MERGED_HOLD_WORDS } from '../../../features/auto/mergedHoldWords';
import { leadAsksOf } from '../../runtime/auto/asks/leadAsksOf';
import { readAutoTreeViews } from './readAutoTreeViews';

const MERGED = {
  number: 421,
  url: 'https://github.com/harborline/ledger-core/pull/421',
  state: 'merged',
  checks: null,
} as const;

const viewOf = async (world: RuntimeWorld) => {
  const [view] = await readAutoTreeViews({
    db: world.state.world.db,
    sessionId: AUTO_SEED_SESSION,
  });
  if (view === undefined) {
    throw new Error('a tree was expected');
  }
  return view;
};

const heldWorld = async () => {
  const world = await makeRuntimeWorld({ capUsd: 10 });
  world.state.ports.setMounts([LEDGER_MOUNT]);
  world.state.ports.setKnownPullRequest(LEDGER_MOUNT.id, MERGED);
  const held = await world.runtime.say({ treeId: world.treeId, text: 'add the csv header' });
  return { world, rowId: held.kind === 'queued' ? held.rowId : '' };
};

describe('the message held for a merged branch', () => {
  it('reads from the saved row, so it is there again after a restart', async () => {
    const { world, rowId } = await heldWorld();

    expect((await viewOf(world)).mergedHold).toEqual({
      messages: [{ rowId, text: 'add the csv header', hasAttachments: false }],
      endedAs: 'merged',
      endedNumbers: [421],
    });
  });

  it('is gone once the message went to the Lead', async () => {
    const { world, rowId } = await heldWorld();

    await world.runtime.sendNow({ treeId: world.treeId, rowId });

    expect((await viewOf(world)).mergedHold).toBeNull();
  });

  it('is absent when nothing is held', async () => {
    const world = await makeRuntimeWorld({ capUsd: 10 });

    expect((await viewOf(world)).mergedHold).toBeNull();
  });

  it('lists every held message oldest first and carries a closed pull request as closed', async () => {
    const world = await makeRuntimeWorld({ capUsd: 10 });
    world.state.ports.setMounts([LEDGER_MOUNT]);
    world.state.ports.setKnownPullRequest(LEDGER_MOUNT.id, { ...MERGED, state: 'closed' });
    await world.runtime.say({ treeId: world.treeId, text: 'add the csv header' });
    world.state.world.clock.advance({ ms: 1000 });
    await world.runtime.say({ treeId: world.treeId, text: 'and a footer' });

    const hold = (await viewOf(world)).mergedHold;

    expect(hold?.endedAs).toBe('closed');
    expect(hold?.endedNumbers).toEqual([421]);
    expect(hold?.messages.map((message) => message.text)).toEqual([
      'add the csv header',
      'and a footer',
    ]);
  });

  it('reads as Needs you, with the words of the card, and counts as an ask', async () => {
    const { world } = await heldWorld();
    const view = await viewOf(world);

    const word = autoTreeWordOf({ view, rootTurn: null, isEnded: false, isRunAsking: false });

    expect(word.lead).toEqual({ stop: 'waitsForYou', reason: 'ask' });
    expect(word.state).toBe('asking');
    expect(word.run).toBe('needsYou');
    expect(leadAsksOf({ view }).map((ask) => ask.kind)).toEqual(['branch_ended']);
    expect(
      autoGlanceOf({ view, rootTurn: null, isEnded: false, isRunAsking: false }).sentence,
    ).toBe(MERGED_HOLD_WORDS.merged);
  });

  it('reads as Done again once the message went to the Lead', async () => {
    const { world, rowId } = await heldWorld();
    await world.runtime.sendNow({ treeId: world.treeId, rowId });

    const view = await viewOf(world);

    expect(leadAsksOf({ view })).toEqual([]);
    expect(
      autoTreeWordOf({ view, rootTurn: null, isEnded: false, isRunAsking: false }).lead.stop,
    ).not.toBe('waitsForYou');
  });
});
