// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { listAutoDelegations } from '@goodboy/db';
import {
  autoTurnEndsWithBlock,
  childTurnEnds,
  makeRuntimeWorld,
  userSays,
  type RuntimeWorld,
} from './testing/runtimeWorld';

const startLead = async (): Promise<RuntimeWorld> => {
  const world = await makeRuntimeWorld();
  await userSays({ world, id: 'outbox-user-1', text: 'check the ledger export' });
  return world;
};

const delegateBlock = (children: ReadonlyArray<Readonly<Record<string, unknown>>>) => ({
  action: 'delegate',
  requestId: 'request-1',
  children,
});

const delegationsOf = (world: RuntimeWorld) =>
  listAutoDelegations({ db: world.state.world.db, treeId: world.treeId });

describe('a task that names a command, whatever the job', () => {
  it.each([
    ['task', { task: 'Run pnpm test on ledger-core.' }],
    ['done when', { task: 'Review the export.', doneWhen: 'Confirm the tests pass.' }],
    ['expected output', { task: 'Review the export.', expected: 'The output of git commit.' }],
  ])('starts the helper anyway when the %s asks for a command', async (_, fields) => {
    const world = await startLead();

    await autoTurnEndsWithBlock({
      world,
      block: delegateBlock([{ role: 'reviewer', reason: 'a review', ...fields }]),
    });

    expect(await delegationsOf(world)).toHaveLength(1);
    expect(world.state.ports.childTurns).toHaveLength(1);
    expect(world.errors).toEqual([]);
  });

  it('gives the Lead no advice with its next message for a scout told to run a command', async () => {
    const world = await startLead();

    await autoTurnEndsWithBlock({
      world,
      block: delegateBlock([
        { role: 'scout', task: 'Run pnpm test on ledger-core.', reason: 'a search' },
      ]),
    });
    const turn = world.state.ports.childTurns[0];
    await childTurnEnds({
      world,
      index: 0,
      text: `Done.\n<<step-done id="${turn?.childAgentId}" status="returned" needs="user">>\nWhich suite?`,
    });

    const told = world.state.ports.autoTurns[1]?.text ?? '';
    expect(told).not.toContain('CHANGED BY THE APP, STARTED ANYWAY');
    expect(told).not.toContain('REFUSED, NOT DONE');
    expect(told).not.toContain('cannot run tests');
    expect(world.state.ports.childTurns).toHaveLength(1);
  });

  it('gives the Lead no advice when an implementer is asked to comment on the pull request', async () => {
    const world = await startLead();

    await autoTurnEndsWithBlock({
      world,
      block: delegateBlock([
        {
          role: 'implementer',
          task: 'Post gh pr comment 421 with the result.',
          reason: 'a fix',
          mount: 'mount-ledger-core',
        },
      ]),
    });
    const turn = world.state.ports.childTurns[0];
    await childTurnEnds({
      world,
      index: 0,
      text: `Done.\n<<step-done id="${turn?.childAgentId}" status="returned" needs="user">>\nWhich thread?`,
    });

    const told = world.state.ports.autoTurns[1]?.text ?? '';
    expect(told).not.toContain('CHANGED BY THE APP, STARTED ANYWAY');
    expect(told).not.toContain('implementer cannot write pull request text');
  });

  it.each([
    ['scribe', 'Answer the review thread with gh pr comment 421.'],
    ['reviewer', 'Review the diff from git diff and the pull request from gh pr view 421.'],
  ])('starts a %s whose task uses only what its row grants', async (role, task) => {
    const world = await startLead();

    await autoTurnEndsWithBlock({
      world,
      block: delegateBlock([
        { role, task, mount: 'mount-ledger-core', reason: 'its row grants it' },
      ]),
    });

    expect(world.state.ports.childTurns).toHaveLength(1);
    expect(world.errors).toEqual([]);
  });

  it('starts a reading helper whose task says make sure', async () => {
    const world = await startLead();

    await autoTurnEndsWithBlock({
      world,
      block: delegateBlock([
        {
          role: 'scout',
          task: 'Find the export callers and make sure the list covers notify-relay.',
          reason: 'a search',
        },
      ]),
    });
    const turn = world.state.ports.childTurns[0];
    await childTurnEnds({
      world,
      index: 0,
      text: `Done.\n<<step-done id="${turn?.childAgentId}" status="returned" needs="user">>\nWhich export?`,
    });

    expect(world.state.ports.childTurns).toHaveLength(1);
    expect(world.errors).toEqual([]);
  });
});
