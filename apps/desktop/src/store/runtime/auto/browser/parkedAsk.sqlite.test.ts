import { describe, expect, it } from 'vitest';
import { listAutoAttemptsOfDelegation, listAutoDelegations, listAutoOutbox } from '@goodboy/db';
import type { AutoDelegation } from '@goodboy/db';
import { stopTree } from '../stopTree';
import {
  autoDelegates,
  autoTurnEnds,
  childTurnEnds,
  makeRuntimeWorld,
  restartedWorld,
  userSays,
  type RuntimeWorld,
} from '../testing/runtimeWorld';

const SITE = 'https://acme.test';
const YES = { site: SITE, answer: 'yes' as const };
const OPEN = { kind: 'open' as const, askId: 'ask-7', label: 'Merge' };

type WorldParams = {
  readonly world: RuntimeWorld;
};

const rowOf = async ({ world }: WorldParams): Promise<AutoDelegation> => {
  const [row] = await listAutoDelegations({ db: world.state.world.db, treeId: world.treeId });
  if (row === undefined) {
    throw new Error('Expected a scout');
  }
  return row;
};

const waiting = async (): Promise<RuntimeWorld> => {
  const world = await makeRuntimeWorld();
  await userSays({ world, id: 'outbox-acme', text: 'merge the request' });
  await autoDelegates({
    world,
    spec: [{ job: 'scout', brief: 'merge the request', browser: SITE }],
  });
  await autoTurnEnds({ world });
  const row = await rowOf({ world });
  await world.runtime.confirm({ delegationId: row.id, decision: 'confirm', tabId: 'live-7' });
  await world.runtime.settled();
  world.state.ports.setBrowser({ lent: { [SITE]: 'live-7' }, answers: [YES], ask: OPEN });
  return world;
};

const gaveUp = ({ world }: WorldParams): Promise<void> => {
  const id = world.state.ports.childTurns[0]?.childAgentId ?? '';
  return childTurnEnds({
    world,
    index: 0,
    text: `Merge waits for a yes.\n<<step-done id="${id}">>`,
  });
};

describe('a question on the page that outlives the turn that asked it', () => {
  it('keeps the agent waiting and says nothing to the Lead', async () => {
    const world = await waiting();
    await gaveUp({ world });
    await world.runtime.drive(world.treeId);

    expect(await rowOf({ world })).toMatchObject({ state: 'paused', questionCycles: 0 });
    expect(world.state.ports.childTurns).toHaveLength(1);
    const rows = await listAutoOutbox({ db: world.state.world.db, treeId: world.treeId });
    expect(rows.map(({ kind }) => kind)).toEqual(['user']);
    expect(world.errors).toEqual([]);
  });

  it('goes on from that step with the same agent once he answers', async () => {
    const world = await waiting();
    await gaveUp({ world });
    world.state.ports.setBrowser({ ask: { kind: 'none' } });
    await world.runtime.drive(world.treeId);
    await world.runtime.settled();

    const [first, second] = world.state.ports.childTurns;
    expect(second?.childAgentId).toBe(first?.childAgentId);
    expect(second?.text).toContain('browser wait --tab live-7 --ask ask-7');
    expect(second?.text).not.toContain('The Lead answered');
    expect((await rowOf({ world })).state).toBe('running');
    expect(world.errors).toEqual([]);
  });

  it('goes on in the same way when he took the tab back, so the agent can say so', async () => {
    const world = await waiting();
    await gaveUp({ world });
    world.state.ports.setBrowser({ lent: {}, ask: { kind: 'gone' } });
    await world.runtime.drive(world.treeId);
    await world.runtime.settled();

    expect(world.state.ports.childTurns).toHaveLength(2);
  });

  it('keeps the agent waiting when the tab could not be read as the turn ended', async () => {
    const world = await waiting();
    const seen = { askId: OPEN.askId, label: OPEN.label };
    world.state.ports.setBrowser({ ask: { kind: 'unread', seen } });
    await gaveUp({ world });
    await world.runtime.drive(world.treeId);
    expect((await rowOf({ world })).state).toBe('paused');

    world.state.ports.setBrowser({ ask: { kind: 'none' } });
    await world.runtime.drive(world.treeId);
    await world.runtime.settled();
    expect(world.state.ports.childTurns[1]?.text).toContain('--ask ask-7');
  });

  it('waits on while nobody can read the tab', async () => {
    const world = await waiting();
    await gaveUp({ world });
    world.state.ports.setBrowser({ ask: { kind: 'unread', seen: null } });
    await world.runtime.drive(world.treeId);

    expect((await rowOf({ world })).state).toBe('paused');
    expect(world.state.ports.childTurns).toHaveLength(1);
  });

  it('shows the start card again when the app restarted while it waited', async () => {
    const world = await waiting();
    await gaveUp({ world });
    const restarted = restartedWorld({ world });
    restarted.state.ports.setBrowser({ lent: {}, answers: [], ask: { kind: 'forgotten' } });
    await restarted.runtime.recover(world.treeId);
    await restarted.runtime.settled();

    const row = await rowOf({ world: restarted });
    expect(row.state).toBe('awaiting_confirm');
    expect(row.request['browser']).toEqual({ url: `${SITE}/`, site: SITE, isRestarted: true });
    await restarted.runtime.confirm({ delegationId: row.id, decision: 'confirm', tabId: 'live-9' });
    await restarted.runtime.settled();
    expect(restarted.state.ports.childTurns[0]?.childAgentId).toBe(row.childAgentId);
    const db = world.state.world.db;
    expect(await listAutoAttemptsOfDelegation({ db, delegationId: row.id })).toHaveLength(2);
    expect(restarted.errors).toEqual([]);
  });

  it('drops the question of a waiting agent when the Lead is stopped', async () => {
    const world = await waiting();
    await gaveUp({ world });
    await stopTree({ ctx: world.state.ctx, treeId: world.treeId });

    expect(world.state.ports.droppedAsks).toMatchObject([{ tabId: 'live-7', site: SITE }]);
  });

  it('drops the question when the turn was stopped', async () => {
    const world = await waiting();
    await childTurnEnds({ world, index: 0, text: '', overrides: { exit: 'cancelled' } });

    expect(world.state.ports.droppedAsks).toMatchObject([{ tabId: 'live-7', site: SITE }]);
    expect((await rowOf({ world })).state).not.toBe('paused');
  });
});
