import { describe, expect, it, vi } from 'vitest';
import { listAutoAttemptsOfDelegation, listAutoDelegations } from '@goodboy/db';
import { AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import { writeAutoLevel } from '../level/writeAutoLevel';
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
const WWW = 'https://www.analytics.acme.test';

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
  it('asks for a provider whose scout can work in the browser, for browser work only', async () => {
    const world = await setup();
    const asked = world.state.ports.routingRequests.at(-1);
    await startWith({ world, tabId: 'live-7' });
    const checkedAgain = world.state.ports.routingRequests.slice(1);

    expect(asked?.isInBrowser).toBe(true);
    expect(checkedAgain.every((request) => request.isInBrowser === true)).toBe(true);

    const reading = await makeRuntimeWorld();
    await userSays({ world: reading, id: 'outbox-acme', text: 'why did the traffic fall' });
    await autoDelegates({ world: reading, spec: [{ job: 'scout', brief: 'read the repo' }] });
    expect(reading.state.ports.routingRequests.at(-1)?.isInBrowser).toBe(false);
  });

  it('does not start a scout kept on a provider that cannot work in the browser', async () => {
    const world = await makeRuntimeWorld();
    world.state.ports.setRouting({
      kind: 'ready',
      provider: 'copilot',
      model: 'gpt-5.5',
      effort: null,
      reason: 'first in your order that fits',
      proposal: 'none',
    });
    await userSays({ world, id: 'outbox-acme', text: 'why did the traffic fall' });
    await autoDelegates({
      world,
      spec: [{ job: 'scout', brief: 'read why the traffic fell', browser: SITE }],
    });
    await autoTurnEnds({ world });
    const message = 'Copilot: cannot use the browser in a scout.';
    world.state.ports.setRouting({ kind: 'blocked', code: 'no_provider', message });
    await startWith({ world, tabId: 'live-7' });

    expect(world.state.ports.childTurns).toHaveLength(0);
    expect((await rowsOf({ world }))[0]?.state).toBe('settled');
    expect(world.errors).toEqual([]);
  });

  it('keeps the goal and the outline for the card and gives the agent the brief alone', async () => {
    const world = await makeRuntimeWorld();
    await userSays({ world, id: 'outbox-acme', text: 'why did the traffic fall' });
    await autoDelegates({
      world,
      spec: [
        {
          job: 'scout',
          brief: 'read why the traffic fell',
          browser: SITE,
          goal: 'Find the reason for the fall',
          outline: ['Open the report', 'Compare two weeks'],
        },
      ],
    });
    await autoTurnEnds({ world });

    expect((await waitingOf({ world })).request).toMatchObject({
      goal: 'Find the reason for the fall',
      outline: ['Open the report', 'Compare two weeks'],
    });
    await startWith({ world, tabId: 'live-7' });
    expect(world.state.ports.childTurns[0]?.text).toContain('read why the traffic fell');
    expect(world.state.ports.childTurns[0]?.text).not.toContain('Find the reason for the fall');
  });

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

  it('starts and goes on with the site the person chose in its place', async () => {
    const world = await setup();
    const row = await waitingOf({ world });
    await world.runtime.confirm({
      delegationId: row.id,
      decision: 'confirm',
      tabId: 'live-7',
      site: WWW,
    });
    await world.runtime.settled();

    expect(world.state.ports.childTurns[0]?.text).toContain(`tab live-7 on ${WWW}`);
    expect((await rowsOf({ world }))[0]?.request['browser']).toEqual({
      url: `${WWW}/`,
      site: WWW,
      tabId: 'live-7',
    });

    await doneWith({ world, index: 0 });
    await autoTurnEnds({ world });
    world.state.ports.setBrowser({ lent: { [WWW]: 'live-7' } });
    await world.runtime.continueChild({
      childAgentId: row.childAgentId,
      text: 'open the pages report too',
      from: 'user',
    });
    await world.runtime.settled();
    expect(world.state.ports.childTurns[1]?.text).toContain(`tab live-7 on ${WWW}`);
    expect(world.errors).toEqual([]);
  });

  it.each([
    ['asks for one click when the Lead goes on 11 minutes after the last act', 11, 'auto', 1],
    ['goes on at once when the Lead does so 9 minutes after it', 9, 'auto', 2],
    ['goes on at once when the person does so 11 minutes after it', 11, 'user', 2],
  ] as const)('%s', async (_name, minutes, from, turns) => {
    const world = await setup();
    const { row } = await startWith({ world, tabId: 'live-7' });
    await doneWith({ world, index: 0 });
    await autoTurnEnds({ world });
    world.state.ports.setBrowser({
      lent: { [SITE]: 'live-7' },
      lastActAt: world.runtime.ctx.now(),
    });
    world.state.world.clock.advance({ ms: minutes * 60_000 });
    await world.runtime.continueChild({
      childAgentId: row.childAgentId,
      text: 'open the pages report too',
      from: from === 'user' ? 'user' : 'auto-message',
    });
    await world.runtime.settled();

    expect(world.state.ports.childTurns).toHaveLength(turns);
    expect(world.errors).toEqual([]);
  });

  it.each([
    ['asks once more at level 5 when the tab was lent with the narrow yes', 5, false, 1],
    ['goes on at level 5 when the tab was lent with the wide yes', 5, true, 2],
    ['starts again below level 5 when the tab still has the wide yes', 3, true, 1],
  ] as const)('%s', async (_name, level, isCovered, turns) => {
    const world = await setup();
    const { row } = await startWith({ world, tabId: 'live-7' });
    await doneWith({ world, index: 0 });
    await autoTurnEnds({ world });
    await writeAutoLevel({
      db: world.state.world.db,
      target: { sessionId: AUTO_SEED_SESSION },
      level,
    });
    world.state.ports.setBrowser({ lent: { [SITE]: 'live-7' }, isCovered });
    await world.runtime.continueChild({
      childAgentId: row.childAgentId,
      text: 'open the pages report too',
      from: 'user',
    });
    await world.runtime.settled();

    expect(world.state.ports.childTurns).toHaveLength(turns);
    expect(world.errors).toEqual([]);
  });

  it('goes on at once a minute after the work ended, however old the last act is', async () => {
    const world = await setup();
    const { row } = await startWith({ world, tabId: 'live-7' });
    await doneWith({ world, index: 0 });
    await autoTurnEnds({ world });
    world.state.ports.setBrowser({
      lent: { [SITE]: 'live-7' },
      lastActAt: world.runtime.ctx.now() - 15 * 60_000,
    });
    world.state.world.clock.advance({ ms: 60_000 });
    await world.runtime.continueChild({
      childAgentId: row.childAgentId,
      text: 'open the pages report too',
      from: 'auto-message',
    });
    await world.runtime.settled();

    expect(world.state.ports.childTurns).toHaveLength(2);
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

  it('outlives a message to the Lead, who reads it at once', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const world = await setup();
    await world.runtime.say({ treeId: world.treeId, text: 'the report is for last week' });
    await world.runtime.settled();

    expect((await waitingOf({ world })).state).toBe('awaiting_confirm');
    expect(world.state.ports.autoTurns.at(-1)?.text).toContain('the report is for last week');
    warn.mockRestore();
  });

  it('gives way to the next work in the browser, and only once that is accepted', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const world = await setup();
    const first = await waitingOf({ world });
    await world.runtime.say({ treeId: world.treeId, text: 'read the orders instead' });
    await world.runtime.settled();
    await autoDelegates({
      world,
      requestId: 'request-refused',
      spec: [{ job: 'scout', brief: '', browser: 'https://orders.acme.test' }],
    });
    expect((await waitingOf({ world })).id).toBe(first.id);

    await autoDelegates({
      world,
      requestId: 'request-orders',
      spec: [{ job: 'scout', brief: 'read the orders', browser: 'https://orders.acme.test' }],
    });

    expect((await waitingOf({ world })).id).not.toBe(first.id);
    expect((await rowsOf({ world })).find(({ id }) => id === first.id)).toMatchObject({
      state: 'settled',
      outcome: 'stopped',
      reason: 'replaced_ask',
    });
    expect(world.state.ports.refusedSites).toEqual([]);
    warn.mockRestore();
  });

  it('remembers a Not now as a no for that site', async () => {
    const world = await setup();
    const row = await waitingOf({ world });
    await world.runtime.confirm({ delegationId: row.id, decision: 'decline' });

    expect(world.state.ports.refusedSites).toEqual([{ sessionId: expect.any(String), site: SITE }]);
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
