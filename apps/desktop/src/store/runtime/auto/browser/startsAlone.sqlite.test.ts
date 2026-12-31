import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AutoLevel } from '@goodboy/core/auto';
import { listAutoDelegations, type AutoDelegation } from '@goodboy/db';
import { AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import { writeAutoLevel } from '../level/writeAutoLevel';
import type { SiteAnswer } from '../ports';
import {
  autoDelegates,
  autoTurnEnds,
  childTurnEnds,
  makeRuntimeWorld,
  restartedWorld,
  userSays,
  type RuntimeWorld,
} from '../testing/runtimeWorld';

const SITE = 'https://reports.acme.test';
const PAGE = `${SITE}/refunds`;

type SetupParams = {
  readonly level: AutoLevel;
  readonly text: string;
  readonly answers?: ReadonlyArray<SiteAnswer> | null;
  readonly child?: Readonly<Record<string, unknown>>;
};

type WorldParams = {
  readonly world: RuntimeWorld;
};

const setup = async ({
  level,
  text,
  answers = [],
  child = {},
}: SetupParams): Promise<RuntimeWorld> => {
  const world = await makeRuntimeWorld();
  await writeAutoLevel({
    db: world.state.world.db,
    target: { sessionId: AUTO_SEED_SESSION },
    level,
  });
  world.state.ports.setBrowser({ answers });
  await userSays({ world, id: 'outbox-acme', text });
  await autoDelegates({
    world,
    spec: [{ job: 'scout', brief: 'add the block', browser: PAGE, ...child }],
  });
  await autoTurnEnds({ world });
  return world;
};

const lastRowOf = async ({ world }: WorldParams): Promise<AutoDelegation> => {
  const rows = await listAutoDelegations({ db: world.state.world.db, treeId: world.treeId });
  const row = rows.find(({ state }) => state !== 'settled') ?? rows.at(-1);
  if (row === undefined) {
    throw new Error('Expected a scout');
  }
  return row;
};

const startsOf = ({ world }: WorldParams) => world.state.ports.browserStarts.map(({ by }) => by);

const NAMED = `Open ${PAGE} and read it.`;
const YES: SiteAnswer = { site: SITE, answer: 'yes' };
const LEVEL: SiteAnswer = { site: SITE, answer: 'level' };
const NO: SiteAnswer = { site: SITE, answer: 'no' };

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('when work in the browser starts without the card', () => {
  it.each([
    ['level 1, after a yes', 1, NAMED, [YES], []],
    ['level 2, after a yes', 2, 'go on', [YES], ['earlier']],
    ['level 4, after a yes', 4, 'go on', [YES], ['earlier']],
    ['level 4, a site he named', 4, NAMED, [], []],
    ['level 4, a site level 5 opened before', 4, NAMED, [LEVEL], []],
    ['level 5, a site he named', 5, NAMED, [], ['level']],
    ['level 5, a site level 5 opened before', 5, NAMED, [LEVEL], ['level']],
    ['level 5, a site nobody named', 5, 'go on', [], []],
    ['level 5, a site he refused', 5, NAMED, [NO], []],
    ['level 5, a yes for another site', 5, 'go on', [{ ...YES, site: 'https://acme.test' }], []],
    ['level 5, answers nobody could read', 5, NAMED, null, []],
  ] as const)('%s', async (_name, level, text, answers, starts) => {
    const world = await setup({ level, text, answers });

    expect(startsOf({ world })).toEqual(starts);
    expect((await lastRowOf({ world })).state).toBe('awaiting_confirm');
    expect(world.state.ports.childTurns).toHaveLength(0);
    expect(world.errors).toEqual([]);
  });

  it('keeps the card when the Lead itself asks to confirm', async () => {
    const world = await setup({ level: 5, text: NAMED, child: { confirm: true } });
    expect(startsOf({ world })).toEqual([]);
  });

  it('never takes the words of the app for his', async () => {
    const world = await setup({ level: 5, text: 'go on', child: { browser: undefined } });
    const id = world.state.ports.childTurns[0]?.childAgentId ?? '';
    await world.runtime.say({ treeId: world.treeId, text: NAMED, origin: 'permission' });
    await childTurnEnds({ world, index: 0, text: `Read it.\n<<step-done id="${id}">>` });
    const outcome = await autoDelegates({
      world,
      requestId: 'request-2',
      spec: [{ job: 'scout', brief: 'read the page', browser: PAGE }],
    });

    expect(outcome).toMatchObject({ isOk: true });
    expect(startsOf({ world })).toEqual([]);
  });

  it('shows one card after a restart, when the answers of before are gone', async () => {
    const world = await setup({ level: 5, text: NAMED });
    const row = await lastRowOf({ world });
    await world.runtime.confirm({ delegationId: row.id, decision: 'confirm', tabId: 'live-7' });
    await world.runtime.settled();
    const id = world.state.ports.childTurns[0]?.childAgentId ?? '';
    await childTurnEnds({ world, index: 0, text: `Read it.\n<<step-done id="${id}">>` });
    await autoTurnEnds({ world });
    const restarted = restartedWorld({ world });
    await restarted.runtime.recover(world.treeId);
    await userSays({ world: restarted, id: 'outbox-again', text: 'read it again' });
    const outcome = await autoDelegates({
      world: restarted,
      requestId: 'request-again',
      spec: [{ job: 'scout', brief: 'read it once more', browser: PAGE }],
    });

    expect(outcome).toMatchObject({ isOk: true });
    expect((await lastRowOf({ world: restarted })).state).toBe('awaiting_confirm');
    expect(restarted.state.ports.browserStarts).toEqual([]);
  });

  it('asks on a site he refused before a restart, whatever he said yes to after', async () => {
    const world = await setup({ level: 5, text: NAMED });
    const row = await lastRowOf({ world });
    await world.runtime.confirm({ delegationId: row.id, decision: 'decline' });
    await world.runtime.settled();
    world.state.ports.browserStarts.length = 0;
    world.state.ports.setBrowser({ answers: [{ site: 'https://northwind.test', answer: 'yes' }] });
    await autoTurnEnds({ world });
    await userSays({ world, id: 'outbox-again', text: 'go on' });
    const outcome = await autoDelegates({
      world,
      requestId: 'request-again',
      spec: [{ job: 'scout', brief: 'read it', browser: PAGE }],
    });

    expect(outcome).toMatchObject({ isOk: true });
    expect(startsOf({ world })).toEqual([]);
  });
});
