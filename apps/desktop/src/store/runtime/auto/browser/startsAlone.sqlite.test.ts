import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AutoLevel } from '@goodboy/core/auto';
import { listAutoDelegations, type AutoDelegation } from '@goodboy/db';
import { AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import { writeAutoLevel } from '../level/writeAutoLevel';
import type { SiteAnswer } from '../ports';
import { coverOf } from './coverOf';
import { readOwnPages } from './readOwnPages';
import { readSessionWork } from './readSessionWork';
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
const SAVE = 'Put the block at the end of the description.';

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
});

describe('the one save he asked for', () => {
  const text = `Open ${PAGE} and read it. ${SAVE}`;

  it('takes with it the files of that message by their whole path, and no other file', async () => {
    const world = await setup({ level: 5, text: 'go on', child: { browser: undefined } });
    const attached = {
      id: 'att-1',
      kind: 'file',
      fileName: 'report.pdf',
      mimeType: 'application/pdf',
      relPath: '.goodboy/attachments/att-1-report.pdf',
    } as const;
    await world.runtime.say({
      treeId: world.treeId,
      text: 'look',
      images: [{ ...attached, id: 'att-0', dir: '/scratch/old' }],
    });
    await world.runtime.say({
      treeId: world.treeId,
      text,
      images: [
        { ...attached, dir: '/scratch/acme/' },
        { ...attached, id: 'att-2' },
      ],
    });

    const { messages } = await readSessionWork({
      db: world.state.world.db,
      sessionId: AUTO_SEED_SESSION,
    });

    expect(messages.map(({ files }) => files)).toEqual([
      [],
      ['/scratch/old/.goodboy/attachments/att-1-report.pdf'],
      ['/scratch/acme/.goodboy/attachments/att-1-report.pdf'],
    ]);
    const last = messages.at(-1);
    const filesOf = (quote: string): ReadonlyArray<string> | undefined =>
      coverOf({
        quote,
        address: PAGE,
        work: {
          messages: last === undefined ? [] : [{ ...last, text: `Open ${PAGE}. ${quote}` }],
          delegations: [],
        },
      })?.files;
    expect(filesOf(SAVE)).toEqual([]);
    expect(filesOf('Put the file in the description.')).toEqual(last?.files);
  });

  it.each([
    ['a wait at the end of his message', `${text} Wait for my ok before you save.`],
    ['two pages in his message', `${text} Compare it with ${SITE}/orders.`],
  ])('is not covered with %s', async (_name, said) => {
    const world = await setup({ level: 5, text: said, child: { save: SAVE } });

    expect(startsOf({ world })).toEqual(['level']);
    expect((await lastRowOf({ world })).request['browser']).not.toHaveProperty('cover');
  });

  it('carries when he said it, so a later word of his closes it', async () => {
    const world = await setup({ level: 5, text, child: { save: SAVE } });
    const { messages } = await readSessionWork({
      db: world.state.world.db,
      sessionId: AUTO_SEED_SESSION,
    });

    expect(messages.at(-1)?.saidAt).toBeGreaterThan(0);
    expect((await lastRowOf({ world })).request['browser']).toMatchObject({
      cover: { saidAt: messages.at(-1)?.saidAt },
    });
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

  it('goes with the start: his sentence, his message and the page he named', async () => {
    const world = await setup({ level: 5, text, child: { save: SAVE } });
    const cover = {
      message: 'outbox-acme',
      saidAt: expect.any(Number),
      sentence: SAVE,
      kind: 'save',
      pages: [PAGE],
      files: [],
      isAgain: false,
    };

    expect(world.state.ports.browserStarts).toMatchObject([{ url: PAGE, site: SITE, cover }]);
    const row = await lastRowOf({ world });
    expect(row.request['browser']).toEqual({ url: PAGE, site: SITE, cover });

    await world.runtime.confirm({ delegationId: row.id, decision: 'confirm', tabId: 'live-7' });
    expect((await lastRowOf({ world })).request['browser']).toEqual({
      url: PAGE,
      site: SITE,
      tabId: 'live-7',
      cover,
    });
  });

  it.each([
    ['a sentence he did not write', { save: 'Publish the report.' }, text],
    ['a page he did not name', { save: SAVE, browser: `${SITE}/orders` }, text],
    ['a whole site', { save: SAVE, browser: SITE }, `Open ${SITE}. ${SAVE}`],
    ['no quote', {}, text],
  ])('is not covered with %s', async (_name, child, said) => {
    const world = await setup({ level: 5, text: said, child });
    expect((await lastRowOf({ world })).request['browser']).not.toHaveProperty('cover');
  });

  it('is in his latest message, never in an earlier one', async () => {
    const world = await setup({ level: 5, text, child: { save: SAVE } });
    await world.runtime.say({ treeId: world.treeId, text: `Read ${PAGE} again.` });
    await world.runtime.settled();
    const outcome = await autoDelegates({
      world,
      requestId: 'request-2',
      spec: [{ job: 'scout', brief: 'add the block again', browser: PAGE, save: SAVE }],
    });

    expect(outcome).toMatchObject({ isOk: true });
    const browser = (await lastRowOf({ world })).request['browser'];
    expect(browser).toMatchObject({ url: PAGE });
    expect(browser).not.toHaveProperty('cover');
  });
});

describe('a restart in the middle of a covered save', () => {
  const text = `Open ${PAGE} and read it. ${SAVE}`;

  const restartedAt = async (): Promise<RuntimeWorld> => {
    const world = await setup({ level: 5, text, child: { save: SAVE } });
    const row = await lastRowOf({ world });
    await world.runtime.confirm({ delegationId: row.id, decision: 'confirm', tabId: 'live-7' });
    await world.runtime.settled();
    world.state.ports.liveRuns.clear();
    const restarted = restartedWorld({ world });
    await restarted.runtime.recover(world.treeId);
    await restarted.runtime.settled();
    return restarted;
  };

  it('keeps which message was used and never the right to save', async () => {
    const world = await restartedAt();
    const row = await lastRowOf({ world });

    expect(row.request['browser']).toEqual({
      url: PAGE,
      site: SITE,
      isRestarted: true,
      usedMessage: 'outbox-acme',
    });
    expect(startsOf({ world })).toEqual([]);

    await world.runtime.confirm({ delegationId: row.id, decision: 'confirm', tabId: 'live-9' });
    expect((await lastRowOf({ world })).request['browser']).toEqual({
      url: PAGE,
      site: SITE,
      tabId: 'live-9',
      usedMessage: 'outbox-acme',
    });
  });

  it('asks for the next work on that site, and marks the save as one of before', async () => {
    const world = await restartedAt();
    const waiting = await lastRowOf({ world });
    await world.runtime.confirm({ delegationId: waiting.id, decision: 'confirm', tabId: 'live-9' });
    await world.runtime.settled();
    const id = world.state.ports.childTurns[0]?.childAgentId ?? '';
    await childTurnEnds({ world, index: 0, text: `Read it.\n<<step-done id="${id}">>` });
    const outcome = await autoDelegates({
      world,
      requestId: 'request-again',
      spec: [{ job: 'scout', brief: 'add the block', browser: PAGE, save: SAVE }],
    });

    expect(outcome).toMatchObject({ isOk: true });
    expect(startsOf({ world })).toEqual([]);
    expect((await lastRowOf({ world })).request['browser']).toMatchObject({
      cover: { message: 'outbox-acme', isAgain: true },
    });
  });
});

describe('a new message from him', () => {
  const closedOf = ({ world }: WorldParams): number => world.state.ports.closedSaves.length;

  it('closes the save of the message before, and a message of the app does not', async () => {
    const world = await setup({ level: 5, text: NAMED });
    const before = closedOf({ world });
    await world.runtime.say({ treeId: world.treeId, text: 'Allowed.', origin: 'permission' });
    expect(closedOf({ world })).toBe(before);

    await world.runtime.say({ treeId: world.treeId, text: 'No.', origin: 'answers' });
    expect(closedOf({ world })).toBe(before + 1);

    await world.runtime.say({ treeId: world.treeId, text: 'wait' });
    expect(world.state.ports.closedSaves.slice(before + 1)).toEqual([AUTO_SEED_SESSION]);
  });

  it('takes the save off a card that still waits for him', async () => {
    const world = await setup({
      level: 4,
      text: `Open ${PAGE} and read it. ${SAVE}`,
      child: { save: SAVE },
    });
    expect((await lastRowOf({ world })).request['browser']).toHaveProperty('cover');

    await world.runtime.say({ treeId: world.treeId, text: 'Do not save anything there.' });
    await world.runtime.settled();

    const row = await lastRowOf({ world });
    expect(row.state).toBe('awaiting_confirm');
    expect(row.request['browser']).toEqual({ url: PAGE, site: SITE });
  });

  it.each([
    ['closes it with his words to a running agent', 'user', 1],
    ['keeps it with the words of the Lead to that agent', 'auto-message', 0],
  ] as const)('%s', async (_name, from, closes) => {
    const world = await setup({ level: 5, text: NAMED });
    const row = await lastRowOf({ world });
    await world.runtime.confirm({ delegationId: row.id, decision: 'confirm', tabId: 'live-7' });
    await world.runtime.settled();
    const before = closedOf({ world });
    await world.runtime.continueChild({
      childAgentId: row.childAgentId,
      text: 'stop there',
      from,
      isBusy: true,
    });

    expect(closedOf({ world }) - before).toBe(closes);
  });
});
