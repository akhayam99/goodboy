// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { approveAutoArtifact, listAutoDelegations, listAutoOutbox } from '@goodboy/db';
import { AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import { brandId, type ArtifactId } from '@goodboy/types';
import { isRecord } from '@goodboy/types/helpers';
import { writeAutoLevel } from './level/writeAutoLevel';
import { registerPlan } from './testing/autoWorld';
import {
  autoCommand,
  autoDelegates,
  autoTurnEnds,
  autoTurnEndsWithBlock,
  childTurnEnds,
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

const startLead = async (text = 'add the ledger export'): Promise<RuntimeWorld> => {
  const world = await makeRuntimeWorld({ capUsd: 10 });
  await userSays({ world, id: 'outbox-user-1', text });
  return world;
};

const delegationsOf = (world: RuntimeWorld) =>
  listAutoDelegations({ db: world.state.world.db, treeId: world.treeId });

const notesOf = async (world: RuntimeWorld): Promise<ReadonlyArray<string>> => {
  const rows = await listAutoOutbox({
    db: world.state.world.db,
    treeId: world.treeId,
    kinds: ['refusal'],
  });
  return rows.flatMap((row) =>
    isRecord(row.payload) && row.payload['code'] === 'noted' ? [String(row.payload['text'])] : [],
  );
};

const adviceOf = ({ data }: { readonly data?: unknown }): string => {
  const lines = isRecord(data) ? data['changedByTheApp'] : null;
  return Array.isArray(lines) ? lines.join('\n') : '';
};

const failedChild = async (): Promise<RuntimeWorld> => {
  const world = await startLead();
  await autoDelegates({ world, spec: { children: [IMPLEMENTER] } });
  await autoTurnEnds({ world });
  await childTurnEnds({
    world,
    index: 0,
    text: 'I could not finish this.',
    overrides: { exit: 'error' },
  });
  return world;
};

describe('a continue that names fields it cannot change', () => {
  it('starts the continue, ignores the fields and tells the Lead which ones', async () => {
    const world = await failedChild();
    const [original] = await delegationsOf(world);

    const outcome = await autoCommand({
      world,
      verb: 'delegate',
      args: {
        'request-id': 'request-continue',
        spec: JSON.stringify({
          children: [
            {
              retryOf: original?.id,
              reason: 'go on',
              task: 'finish the export',
              artifacts: ['artifact-plan-1'],
              weight: 'heavy',
            },
          ],
        }),
      },
    });

    expect(outcome).toMatchObject({ isOk: true });
    expect(adviceOf(outcome)).toContain('"artifacts", "weight" were ignored');
    expect(await delegationsOf(world)).toHaveLength(2);
    expect(await notesOf(world)).toHaveLength(1);
  });

  it('shows no refusal for it in the timeline', async () => {
    const world = await failedChild();
    const [original] = await delegationsOf(world);
    await autoCommand({
      world,
      verb: 'delegate',
      args: {
        'request-id': 'request-continue',
        spec: JSON.stringify({
          children: [{ retryOf: original?.id, reason: 'go on', weight: 'heavy' }],
        }),
      },
    });

    const rows = await listAutoOutbox({
      db: world.state.world.db,
      treeId: world.treeId,
      kinds: ['refusal'],
    });
    expect(rows.every((row) => isRecord(row.payload) && row.payload['code'] === 'noted')).toBe(
      true,
    );
  });
});

describe('a read that the matcher used to take for a write', () => {
  it.each([
    ['reviewer', 'Run git fetch origin, then read git diff main...HEAD and review it.'],
    ['implementer', 'Read the pull request with gh pr view 421 and implement what it asks.'],
    ['implementer', 'Implement what the PR #421 asks for.'],
  ])('starts a %s with no advice for: %s', async (role, task) => {
    const world = await startLead();

    const outcome = await autoDelegates({
      world,
      spec: { children: [{ role, task, reason: 'a task', mount: 'mount-ledger-core' }] },
    });

    expect(outcome).toMatchObject({ isOk: true });
    expect(adviceOf(outcome)).toBe('');
    expect(await notesOf(world)).toEqual([]);
  });

  it('gives no advice for an implementer asked to post a pull request comment', async () => {
    const world = await startLead();

    const outcome = await autoDelegates({
      world,
      spec: {
        children: [{ ...IMPLEMENTER, task: 'Post the result with gh pr comment 421.' }],
      },
    });

    expect(outcome).toMatchObject({ isOk: true });
    expect(adviceOf(outcome)).toBe('');
  });
});

describe('a role the user named', () => {
  it('starts the implementer the Lead picked and gives no advice when the user asked for it', async () => {
    const world = await startLead('start an implementer please');

    const outcome = await autoDelegates({
      world,
      spec: {
        children: [
          {
            ...IMPLEMENTER,
            title: 'Add tests for the retry cap',
            task: 'Add tests for the retry cap of ledger-core.',
            userAsked: true,
          },
        ],
      },
    });

    expect(outcome).toMatchObject({ isOk: true });
    expect(adviceOf(outcome)).toBe('');
    expect((await delegationsOf(world)).map((row) => row.role)).toEqual(['implementer']);
  });
});

describe('small mistakes in a block', () => {
  it('reads confirm as a boolean and starts the nearest role', async () => {
    const world = await startLead();

    const outcome = await autoDelegates({
      world,
      spec: {
        children: [
          {
            role: 'developer',
            task: 'add the export',
            mount: 'mount-ledger-core',
            confirm: 'true',
          },
        ],
      },
    });

    expect(outcome).toMatchObject({ isOk: true });
    const advice = adviceOf(outcome);
    expect(advice).toContain('started as implementer');
    expect(advice).toContain('read as true');
    const [started] = await delegationsOf(world);
    expect(started).toMatchObject({ role: 'implementer', state: 'awaiting_confirm' });
  });

  it('adds the one approved plan to a writer that left it out', async () => {
    const world = await makeRuntimeWorld({
      capUsd: 10,
      agentIds: ['agent-planner'],
      planIds: [{ id: 'plan-acme', agentId: 'agent-planner' }],
    });
    await userSays({ world, id: 'outbox-user-1', text: 'go with the plan' });
    await registerPlan({ world: world.state.world, id: 'plan-acme', agentId: 'agent-planner' });
    await writeAutoLevel({
      db: world.state.world.db,
      target: { sessionId: AUTO_SEED_SESSION },
      level: 3,
    });
    await approveAutoArtifact({
      db: world.state.world.db,
      artifactId: brandId<ArtifactId>({ value: 'plan-acme' }),
      expectedRevision: 1,
    });

    const outcome = await autoDelegates({ world, spec: { children: [IMPLEMENTER] } });

    expect(outcome).toMatchObject({ isOk: true });
    expect(adviceOf(outcome)).toContain('the approved plan plan-acme was added');
  });
});

describe('the short delegate block', () => {
  it('starts an implementer from job, area, brief and done-when alone', async () => {
    const world = await startLead();

    const outcome = await autoDelegates({
      world,
      spec: {
        children: [
          {
            job: 'implementer',
            area: 'mount-ledger-core',
            brief: 'add the export',
            'done-when': 'the export is added and the tests pass',
          },
        ],
      },
    });

    expect(outcome).toMatchObject({ isOk: true });
    const [started] = await delegationsOf(world);
    expect(started).toMatchObject({ role: 'implementer' });
    expect(started?.request).toMatchObject({
      task: 'add the export',
      doneWhen: 'the export is added and the tests pass',
    });
  });

  it('starts a scout for a job it does not know, and says so', async () => {
    const world = await startLead();

    const outcome = await autoDelegates({
      world,
      spec: { children: [{ job: 'wizard', area: 'mount-ledger-core', brief: 'read the exports' }] },
    });

    expect(outcome).toMatchObject({ isOk: true });
    expect(adviceOf(outcome)).toContain('started as scout');
    expect((await delegationsOf(world)).map((row) => row.role)).toEqual(['scout']);
  });

  it('is a no-op when the children list is empty', async () => {
    const world = await startLead();

    const outcome = await autoDelegates({ world, spec: { children: [] } });

    expect(outcome).toMatchObject({ isOk: true, data: { accepted: false } });
    expect(await delegationsOf(world)).toHaveLength(0);
  });
});

describe('a block with one child that cannot start', () => {
  it('starts the valid child and reports the other', async () => {
    const world = await startLead();

    const outcome = await autoDelegates({
      world,
      spec: {
        children: [
          IMPLEMENTER,
          { role: 'scout', reason: 'magic' },
          { role: 'scout', task: 'read it', reason: 'orientation', mount: 'no-such-mount' },
        ],
      },
    });

    expect(outcome).toMatchObject({
      isOk: true,
      data: { notStarted: [{ slot: 1, code: 'spec_invalid' }, { slot: 2 }] },
    });
    expect((await delegationsOf(world)).map((row) => row.role)).toEqual(['implementer']);
  });

  it('refuses the whole block when no child can start', async () => {
    const world = await startLead();

    const outcome = await autoDelegates({
      world,
      spec: { children: [{ role: 'scout', reason: 'magic' }] },
    });

    expect(outcome).toMatchObject({ isOk: false, code: 'spec_invalid' });
    expect(await delegationsOf(world)).toHaveLength(0);
  });
});

describe('the advice reaches the Lead', () => {
  it('rides with the next message the Lead gets', async () => {
    const world = await startLead();
    await autoTurnEndsWithBlock({
      world,
      block: {
        action: 'delegate',
        requestId: 'request-1',
        children: [
          {
            role: 'developer',
            task: 'Add the retry cap to ledger-core.',
            reason: 'a change',
            mount: 'mount-ledger-core',
          },
        ],
      },
    });
    const turn = world.state.ports.childTurns[0];
    await childTurnEnds({
      world,
      index: 0,
      text: `Done.\n<<step-done id="${turn?.childAgentId}" status="returned" needs="user">>\nWhich suite?`,
    });

    expect(world.state.ports.autoTurns[1]?.text ?? '').toContain(
      'CHANGED BY THE APP, STARTED ANYWAY',
    );
  });
});
