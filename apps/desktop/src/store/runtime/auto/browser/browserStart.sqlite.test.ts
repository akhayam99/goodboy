import { describe, expect, it } from 'vitest';
import { listAutoAttemptsOfDelegation, listAutoDelegations } from '@goodboy/db';
import {
  autoDelegates,
  autoTurnEnds,
  childTurnEnds,
  makeRuntimeWorld,
  restartedWorld,
  userSays,
  type RuntimeWorld,
} from '../testing/runtimeWorld';

const SITE = 'https://analytics.acme.test';

type WorldParams = {
  readonly world: RuntimeWorld;
};

const setup = async (): Promise<RuntimeWorld> => {
  const world = await makeRuntimeWorld();
  await userSays({ world, id: 'outbox-acme', text: 'why did the traffic fall' });
  await autoDelegates({
    world,
    spec: [{ job: 'scout', brief: 'read why the traffic fell', browser: SITE }],
  });
  await autoTurnEnds({ world });
  return world;
};

const rowsOf = ({ world }: WorldParams) =>
  listAutoDelegations({ db: world.state.world.db, treeId: world.treeId });

const waitingOf = async ({ world }: WorldParams) => {
  const row = (await rowsOf({ world })).find((entry) => entry.state === 'awaiting_confirm');
  if (row === undefined) {
    throw new Error('Expected a scout that waits for the click');
  }
  return row;
};

const startWith = async ({ world, tabId }: WorldParams & { readonly tabId: string }) => {
  const row = await waitingOf({ world });
  const outcome = await world.runtime.confirm({
    delegationId: row.id,
    decision: 'confirm',
    tabId,
  });
  await world.runtime.settled();
  return { outcome, row };
};

const doneWith = ({ world, index }: WorldParams & { readonly index: number }): Promise<void> => {
  const id = world.state.ports.childTurns[index]?.childAgentId ?? '';
  return childTurnEnds({ world, index, text: `Read the report.\n<<step-done id="${id}">>` });
};

describe('the click that starts a scout in the browser', () => {
  it('refuses a yes that brings no tab and keeps the card', async () => {
    const world = await setup();
    const row = await waitingOf({ world });

    expect(await world.runtime.confirm({ delegationId: row.id, decision: 'confirm' })).toBe(
      'refused',
    );
    expect((await waitingOf({ world })).id).toBe(row.id);
    expect(world.state.ports.childTurns).toHaveLength(0);
  });

  it('starts at once with the tab and the site in the kickoff', async () => {
    const world = await setup();
    const { outcome } = await startWith({ world, tabId: 'live-7' });

    expect(outcome).toBe('confirmed');
    expect(world.state.ports.childTurns).toHaveLength(1);
    expect(world.state.ports.childTurns[0]?.text).toContain(`tab live-7 on ${SITE}`);
    expect(world.errors).toEqual([]);
  });

  it('shows the card again after a restart in the middle and goes on with the same agent', async () => {
    const world = await setup();
    const { row } = await startWith({ world, tabId: 'live-7' });
    world.state.ports.liveRuns.clear();
    const restarted = restartedWorld({ world });
    await restarted.runtime.recover(world.treeId);
    await restarted.runtime.settled();

    const waiting = await waitingOf({ world: restarted });
    expect(waiting.id).toBe(row.id);
    expect(waiting.request['browser']).toEqual({ url: `${SITE}/`, site: SITE, isRestarted: true });
    expect(restarted.state.ports.childTurns).toHaveLength(0);

    const again = await startWith({ world: restarted, tabId: 'live-9' });
    expect(again.outcome).toBe('confirmed');
    const [turn] = restarted.state.ports.childTurns;
    expect(turn?.childAgentId).toBe(row.childAgentId);
    expect(turn?.text).toContain(`tab live-9 on ${SITE}`);
    expect(turn?.text).not.toContain('live-7');
    expect(turn?.text).toContain('Goodboy restarted');

    await doneWith({ world: restarted, index: 0 });
    const db = world.state.world.db;
    expect(await listAutoAttemptsOfDelegation({ db, delegationId: row.id })).toHaveLength(2);
    expect(restarted.errors).toEqual([]);
  });

  it('can be declined after a restart', async () => {
    const world = await setup();
    const { row } = await startWith({ world, tabId: 'live-7' });
    world.state.ports.liveRuns.clear();
    const restarted = restartedWorld({ world });
    await restarted.runtime.recover(world.treeId);

    expect(await restarted.runtime.confirm({ delegationId: row.id, decision: 'decline' })).toBe(
      'declined',
    );
    await restarted.runtime.drive(world.treeId);
    expect(restarted.state.ports.childTurns).toHaveLength(0);
    expect(restarted.errors).toEqual([]);
  });

  it('is retired by the next message to the Lead', async () => {
    const world = await setup();
    await world.runtime.say({ treeId: world.treeId, text: 'leave it, read the repo instead' });
    await world.runtime.settled();

    expect(await rowsOf({ world })).toMatchObject([
      { state: 'settled', outcome: 'stopped', reason: 'new_message' },
    ]);
    expect(world.state.ports.autoTurns.at(-1)?.text).toContain('read the repo instead');
  });

  it('keeps the card when the app itself writes to the Lead', async () => {
    const world = await setup();
    await world.runtime.say({
      treeId: world.treeId,
      text: 'The user allowed the push.',
      origin: 'permission',
    });

    expect((await waitingOf({ world })).state).toBe('awaiting_confirm');
  });

  it('continues without a second click while the tab is still lent, and asks again after', async () => {
    const world = await setup();
    const { row } = await startWith({ world, tabId: 'live-7' });
    await doneWith({ world, index: 0 });
    await autoTurnEnds({ world });
    world.state.ports.setBrowser({ lent: { [SITE]: 'live-7' } });
    await world.runtime.continueChild({
      childAgentId: row.childAgentId,
      text: 'open the pages report too',
      from: 'user',
    });
    await world.runtime.settled();

    expect(world.state.ports.childTurns).toHaveLength(2);
    expect(world.state.ports.childTurns[1]?.text).toContain(`tab live-7 on ${SITE}`);

    await doneWith({ world, index: 1 });
    await autoTurnEnds({ world });
    world.state.ports.setBrowser({ lent: {} });
    await world.runtime.continueChild({
      childAgentId: row.childAgentId,
      text: 'and the last week',
      from: 'user',
    });
    await world.runtime.settled();

    expect(world.state.ports.childTurns).toHaveLength(2);
    expect((await waitingOf({ world })).childAgentId).toBe(row.childAgentId);
    expect(world.errors).toEqual([]);
  });
});
