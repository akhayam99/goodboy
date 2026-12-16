import { describe, expect, it } from 'vitest';
import { getAutoTree, listAutoDelegations } from '@goodboy/db';
import { prepareRetry } from './prepareRetry';
import {
  autoDelegates,
  autoTurnEnds,
  childTurnEnds,
  makeRuntimeWorld,
  userSays,
  type RuntimeWorld,
} from './testing/runtimeWorld';

const LIGHT_FIX = {
  role: 'implementer',
  task: 'rename the retry limit constant in ledger-core',
  reason: 'a change of one file',
  mount: 'mount-ledger-core',
  difficulty: 'light',
};

const delegationsOf = (world: RuntimeWorld) =>
  listAutoDelegations({ db: world.state.world.db, treeId: world.treeId });

const latestOf = async (world: RuntimeWorld) => {
  const rows = await delegationsOf(world);
  const latest = rows[rows.length - 1];
  if (latest === undefined) {
    throw new Error('a delegation was expected');
  }
  return latest;
};

type NotOkParams = {
  readonly world: RuntimeWorld;
  readonly index: number;
  readonly failure?: string;
};

const endsNotOk = ({ world, index, failure }: NotOkParams) =>
  childTurnEnds({
    world,
    index,
    text: 'I could not finish this.',
    overrides: { exit: 'error', ...(failure === undefined ? {} : { failure }) },
  });

type ContinueParams = {
  readonly world: RuntimeWorld;
  readonly requestId: string;
};

const leadContinues = async ({ world, requestId }: ContinueParams) => {
  world.state.world.clock.advance({ ms: 1_000 });
  return autoDelegates({
    world,
    requestId,
    spec: { children: [{ retryOf: (await latestOf(world)).id, reason: 'the build is fixed' }] },
  });
};

const lightNotOk = async (): Promise<RuntimeWorld> => {
  const world = await makeRuntimeWorld({ capUsd: 10 });
  await userSays({ world, id: 'outbox-user-1', text: 'rename the retry limit' });
  await autoDelegates({ world, spec: { children: [LIGHT_FIX] } });
  await autoTurnEnds({ world });
  await endsNotOk({ world, index: 0 });
  return world;
};

describe('a light agent that comes back not ok twice', () => {
  it('is continued once, then the next continue is refused and starts nothing', async () => {
    const world = await lightNotOk();

    const first = await leadContinues({ world, requestId: 'request-continue-1' });
    await autoTurnEnds({ world });
    await endsNotOk({ world, index: 1 });
    const second = await leadContinues({ world, requestId: 'request-continue-2' });

    expect(first).toMatchObject({ isOk: true });
    expect(second).toMatchObject({ isOk: false, code: 'second_not_ok' });
    expect(await delegationsOf(world)).toHaveLength(2);
  });

  it('is still admitted when the user retries it', async () => {
    const world = await lightNotOk();
    await leadContinues({ world, requestId: 'request-continue-1' });
    await autoTurnEnds({ world });
    await endsNotOk({ world, index: 1 });
    const tree = await getAutoTree({ db: world.state.world.db, treeId: world.treeId });
    if (tree === null) {
      throw new Error('a tree was expected');
    }

    const outcome = await prepareRetry({
      ctx: world.state.ctx,
      tree,
      child: {
        role: null,
        title: null,
        task: 'try once more',
        reason: 'the user asked',
        roleReason: null,
        provider: null,
        model: null,
        effort: null,
        modelReason: null,
        taskType: null,
        difficulty: null,
        doneWhen: null,
        expected: null,
        artifactIds: [],
        mount: null,
        revises: null,
        changeFrom: [],
        publish: null,
        facts: [],
        decisions: [],
        forQuestion: null,
        retryOf: (await latestOf(world)).id,
        replaces: null,
        shouldConfirm: false,
        isMergeAsked: false,
        isUserAsked: false,
        step: null,
      },
      slot: 0,
      batchRetries: new Set(),
      batchRebriefs: [],
      isConfirmGated: false,
      from: 'user',
    });

    expect(outcome).toMatchObject({ kind: 'resolve' });
  });

  it('is still admitted when the retry is a proposal', async () => {
    const world = await lightNotOk();
    await leadContinues({ world, requestId: 'request-continue-1' });
    await autoTurnEnds({ world });
    await endsNotOk({ world, index: 1 });
    const tree = await getAutoTree({ db: world.state.world.db, treeId: world.treeId });
    if (tree === null) {
      throw new Error('a tree was expected');
    }

    const outcome = await prepareRetry({
      ctx: world.state.ctx,
      tree,
      child: {
        role: null,
        title: null,
        task: 'try once more',
        reason: 'the user asked',
        roleReason: null,
        provider: null,
        model: null,
        effort: null,
        modelReason: null,
        taskType: null,
        difficulty: null,
        doneWhen: null,
        expected: null,
        artifactIds: [],
        mount: null,
        revises: null,
        changeFrom: [],
        publish: null,
        facts: [],
        decisions: [],
        forQuestion: null,
        retryOf: (await latestOf(world)).id,
        replaces: null,
        shouldConfirm: false,
        isMergeAsked: false,
        isUserAsked: false,
        step: null,
      },
      slot: 0,
      batchRetries: new Set(),
      batchRebriefs: [],
      isConfirmGated: true,
    });

    expect(outcome).toMatchObject({ kind: 'resolve' });
  });

  it('does not count a start refused by the provider', async () => {
    const world = await makeRuntimeWorld({ capUsd: 10 });
    await userSays({ world, id: 'outbox-user-1', text: 'rename the retry limit' });
    await autoDelegates({ world, spec: { children: [LIGHT_FIX] } });
    await autoTurnEnds({ world });
    await childTurnEnds({
      world,
      index: 0,
      text: '',
      overrides: { exit: 'error', failure: 'model_not_available' },
    });
    await leadContinues({ world, requestId: 'request-continue-1' });
    await autoTurnEnds({ world });
    await endsNotOk({ world, index: 1 });

    const outcome = await leadContinues({ world, requestId: 'request-continue-2' });

    expect(outcome).toMatchObject({ isOk: true });
    expect(await delegationsOf(world)).toHaveLength(3);
  });
});
