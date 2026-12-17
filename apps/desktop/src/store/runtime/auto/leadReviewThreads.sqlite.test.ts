// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { listAutoDelegations, listAutoOutbox } from '@goodboy/db';
import { isRecord } from '@goodboy/types/helpers';
import {
  autoCommand,
  autoDelegates,
  makeRuntimeWorld,
  userSays,
  type RuntimeWorld,
} from './testing/runtimeWorld';

const IMPLEMENTER = {
  role: 'implementer',
  task: 'add the export',
  reason: 'a code change',
  mount: 'mount-ledger-core',
};

const SCOUT = { role: 'scout', task: 'read the callers', reason: 'orientation' };

const startLead = async (): Promise<RuntimeWorld> => {
  const world = await makeRuntimeWorld({ capUsd: 10 });
  await userSays({ world, id: 'outbox-user-1', text: 'add the ledger export' });
  return world;
};

const delegationsOf = (world: RuntimeWorld) =>
  listAutoDelegations({ db: world.state.world.db, treeId: world.treeId });

const refusalRowsOf = (world: RuntimeWorld) =>
  listAutoOutbox({ db: world.state.world.db, treeId: world.treeId, kinds: ['refusal'] });

type OutcomeLike = { readonly data?: unknown };

const dataOf = ({ data }: OutcomeLike): Readonly<Record<string, unknown>> =>
  isRecord(data) ? data : {};

const adviceOf = (outcome: OutcomeLike): string => {
  const lines = dataOf(outcome)['changedByTheApp'];
  return Array.isArray(lines) ? lines.join('\n') : '';
};

describe('advice only for the children that started', () => {
  it('gives no repair advice for a child that was not started', async () => {
    const world = await startLead();

    const outcome = await autoDelegates({
      world,
      spec: {
        children: [
          SCOUT,
          { role: 'developer', task: 'add the export', reason: 'x', mount: 'no-such-mount' },
        ],
      },
    });

    expect(outcome).toMatchObject({ isOk: true, data: { notStarted: [{ slot: 1 }] } });
    expect(adviceOf(outcome)).not.toContain('started as implementer');
    expect((await delegationsOf(world)).map((row) => row.role)).toEqual(['scout']);
  });
});

describe('a child the admission refuses on its own', () => {
  it('starts the unaffected child and names the other as not started', async () => {
    const world = await startLead();

    const outcome = await autoDelegates({
      world,
      spec: { children: [SCOUT, { ...SCOUT, task: 'read the plan', artifacts: ['missing'] }] },
    });

    expect(outcome).toMatchObject({
      isOk: true,
      data: { notStarted: [{ slot: 1, code: 'artifact_unknown' }] },
    });
    expect(await delegationsOf(world)).toHaveLength(1);
  });

  it('refuses the block when every child is refused by the admission', async () => {
    const world = await startLead();

    const outcome = await autoDelegates({
      world,
      spec: { children: [{ ...SCOUT, artifacts: ['missing'] }] },
    });

    expect(outcome).toMatchObject({ isOk: false, code: 'artifact_unknown' });
    expect(await delegationsOf(world)).toHaveLength(0);
  });
});

describe('the outcome of a partly started block', () => {
  it('is stored with the admission and comes back on a replay', async () => {
    const world = await startLead();
    const spec = JSON.stringify({
      children: [
        { ...IMPLEMENTER, role: 'developer' },
        { role: 'wizard', task: 'cast it', reason: 'magic' },
      ],
    });
    const args = { 'request-id': 'request-partial', spec };

    const first = await autoCommand({ world, verb: 'delegate', args });
    const replay = await autoCommand({ world, verb: 'delegate', args });

    expect(dataOf(first)['notStarted']).toMatchObject([{ slot: 1, code: 'role_unknown' }]);
    expect(dataOf(replay)).toMatchObject({
      replayed: true,
      notStarted: [{ slot: 1, code: 'role_unknown' }],
    });
    expect(adviceOf(replay)).toContain('started as implementer');
    const rows = await refusalRowsOf(world);
    expect(rows.filter((row) => row.joinKey.endsWith(':partial'))).toHaveLength(1);
  });

  it('marks the not started children as partial, so they never count as a refused turn', async () => {
    const world = await startLead();

    await autoDelegates({
      world,
      spec: { children: [SCOUT, { role: 'wizard', task: 'cast it', reason: 'magic' }] },
    });

    const partial = (await refusalRowsOf(world)).filter(
      (row) => isRecord(row.payload) && row.payload['isPartial'] === true,
    );
    expect(partial).toHaveLength(1);
  });
});
