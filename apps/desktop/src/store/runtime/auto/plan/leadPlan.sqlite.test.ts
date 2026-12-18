import { describe, expect, it } from 'vitest';
import {
  approveAutoArtifact,
  getArtifact,
  getAutoArtifact,
  listAutoDelegations,
  listAutoOutbox,
} from '@goodboy/db';
import { AUTO_SEED_ROOT } from '@goodboy/db/test-helpers/auto-seeds';
import { brandId, type ArtifactId } from '@goodboy/types';
import {
  autoTurnEnds,
  autoTurnEndsWithBlock,
  childTurnEnds,
  makeRuntimeWorld,
  userSays,
  type RuntimeWorld,
} from '../testing/runtimeWorld';
import { readLeadPlan } from './readLeadPlan';
import { patchLeadPlan } from './writeLeadPlan';

const step = (id: string, after: ReadonlyArray<string> = []) => ({
  id,
  title: `Step ${id} of the credit retry`,
  task: `Do ${id} in ledger-core.`,
  after,
});

const PLAN = {
  action: 'plan',
  title: 'Credit retry',
  approach: 'Change the ledger first, then the notify relay that reads it.',
  steps: [step('1'), step('2', ['1']), step('3', ['2'])],
};

const WRITER = {
  role: 'implementer',
  title: 'Change the ledger',
  task: 'Add the retry limit to ledger-core.',
  reason: 'a code change',
  mount: 'mount-ledger-core',
  step: '1',
};

const READER = {
  role: 'scout',
  title: 'Read the relay',
  task: 'Find where notify-relay reads the ledger.',
  reason: 'orientation',
  step: '2',
};

const started = async (): Promise<RuntimeWorld> => {
  const world = await makeRuntimeWorld({ capUsd: 10 });
  await userSays({ world, id: 'outbox-user-1', text: 'move the credit retry to the ledger' });
  return world;
};

const planOf = async (world: RuntimeWorld) =>
  readLeadPlan({
    db: world.state.world.db,
    tree: { id: world.treeId, rootAgentId: AUTO_SEED_ROOT },
  });

const refusalsOf = async (world: RuntimeWorld) =>
  (await listAutoOutbox({ db: world.state.world.db, treeId: world.treeId })).filter(
    (row) => row.kind === 'refusal',
  );

const say = async (world: RuntimeWorld, id: string): Promise<void> =>
  userSays({ world, id, text: 'go on' });

describe('the Lead plan block', () => {
  it('writes the plan as an artifact of the Lead and says it in one line', async () => {
    const world = await started();

    await autoTurnEndsWithBlock({ world, block: PLAN });

    const plan = await planOf(world);
    expect(plan).toMatchObject({ title: 'Credit retry', revision: 1, approval: 'needs_approval' });
    expect(plan?.plan.steps.map((entry) => entry.id)).toEqual(['1', '2', '3']);
    expect(plan?.plan.steps[1]?.after).toEqual(['1']);
    expect(world.state.ports.approvalNotes.map((note) => note.message)).toEqual([
      'Plan v1: 3 steps',
    ]);
    expect(world.state.ports.refreshes.length).toBeGreaterThan(0);
    expect(await refusalsOf(world)).toHaveLength(0);
  });

  it('writes the plan when the Lead leaves out the markers and fences the object', async () => {
    const world = await started();

    await autoTurnEnds({
      world,
      text: `Here is the plan.\n\n\`\`\`json\n${JSON.stringify(PLAN)}\n\`\`\``,
    });

    expect(await planOf(world)).toMatchObject({ title: 'Credit retry', revision: 1 });
    expect(await refusalsOf(world)).toHaveLength(0);
  });

  it('refuses a second plan and a plan of one step, and writes nothing', async () => {
    const world = await started();
    await autoTurnEndsWithBlock({ world, block: PLAN });
    await say(world, 'outbox-user-2');

    await autoTurnEndsWithBlock({ world, block: { ...PLAN, title: 'Another' } });
    await say(world, 'outbox-user-3');
    await autoTurnEndsWithBlock({
      world,
      block: { ...PLAN, steps: [step('1')] },
    });

    expect((await planOf(world))?.title).toBe('Credit retry');
    expect((await refusalsOf(world)).length).toBeGreaterThanOrEqual(2);
  });

  it('holds a writer of the plan until the user approves it, and lets a reader go', async () => {
    const world = await started();
    await autoTurnEndsWithBlock({ world, block: PLAN });
    await say(world, 'outbox-user-2');

    await autoTurnEndsWithBlock({
      world,
      block: { action: 'delegate', requestId: 'r1', children: [WRITER, READER] },
    });

    const kept = await listAutoDelegations({ db: world.state.world.db, treeId: world.treeId });
    expect(kept.map((row) => row.role)).toEqual([READER.role]);
    const refusal = (await refusalsOf(world)).at(-1);
    expect(refusal?.payload).toMatchObject({ code: 'artifact_unapproved', isPartial: true });
  });

  it('starts a writer of an approved plan with its step id on the child', async () => {
    const world = await started();
    await autoTurnEndsWithBlock({ world, block: PLAN });
    const plan = await planOf(world);
    await approveAutoArtifact({
      db: world.state.world.db,
      artifactId: plan?.artifactId ?? brandId<ArtifactId>({ value: '' }),
      expectedRevision: 1,
    });
    await say(world, 'outbox-user-2');

    await autoTurnEndsWithBlock({
      world,
      block: { action: 'delegate', requestId: 'r1', children: [WRITER, READER] },
    });

    const rows = await listAutoDelegations({ db: world.state.world.db, treeId: world.treeId });
    expect(rows.map((row) => row.request['step'])).toEqual(['1', '2']);
    expect(String(rows[0]?.request['kickoff'])).toContain('**Plan step** 1 of the plan');
  });

  it('refuses an old style step id such as s1', async () => {
    const world = await started();

    await autoTurnEndsWithBlock({
      world,
      block: { ...PLAN, steps: [step('s1'), step('s2', ['s1'])] },
    });

    expect(await planOf(world)).toBeNull();
    expect(JSON.stringify((await refusalsOf(world)).at(-1)?.payload)).toContain(
      'a number with an optional letter',
    );
  });

  it('refuses revises of the Lead plan and starts nothing', async () => {
    const world = await started();
    await autoTurnEndsWithBlock({ world, block: PLAN });
    const plan = await planOf(world);
    await say(world, 'outbox-user-2');

    await autoTurnEndsWithBlock({
      world,
      block: {
        action: 'delegate',
        requestId: 'r1',
        children: [
          {
            role: 'planner',
            title: 'Rework the plan',
            task: 'Rework the credit retry plan.',
            reason: 'a better plan',
            revises: { artifactId: plan?.artifactId, expectedRevision: 1 },
          },
        ],
      },
    });

    expect(
      await listAutoDelegations({ db: world.state.world.db, treeId: world.treeId }),
    ).toHaveLength(0);
    expect(JSON.stringify((await refusalsOf(world)).at(-1)?.payload)).toContain('is your own plan');
  });

  it('discards the plan at once when the Lead closes it, with no ask to the user', async () => {
    const world = await started();
    await autoTurnEndsWithBlock({ world, block: PLAN });
    const plan = await planOf(world);
    await say(world, 'outbox-user-2');

    await autoTurnEndsWithBlock({
      world,
      block: {
        action: 'close',
        target: plan?.artifactId,
        as: 'discarded',
        reason: 'the work changed',
      },
    });

    expect(await planOf(world)).toBeNull();
  });

  it('keeps a chain step number out of the plan that comes after it', async () => {
    const world = await started();
    await autoTurnEndsWithBlock({
      world,
      block: { action: 'delegate', requestId: 'r0', children: [{ ...READER, step: undefined }] },
    });
    await say(world, 'outbox-user-2');
    await autoTurnEndsWithBlock({ world, block: PLAN });
    await say(world, 'outbox-user-3');

    const text = world.state.ports.autoTurns.at(-1)?.text ?? '';
    expect(text).toContain('- 1 Step 1 of the credit retry: no agent yet');

    const plan = await planOf(world);
    await autoTurnEndsWithBlock({
      world,
      block: {
        action: 'plan',
        artifact: plan?.artifactId,
        revision: 1,
        patch: [{ op: 'drop', step: '1', reason: 'not needed' }],
      },
    });
    expect((await planOf(world))?.revision).toBe(2);
  });

  it('refuses a child whose step is not in the plan, and starts nothing', async () => {
    const world = await started();
    await autoTurnEndsWithBlock({ world, block: PLAN });
    await say(world, 'outbox-user-2');

    await autoTurnEndsWithBlock({
      world,
      block: { action: 'delegate', requestId: 'r1', children: [{ ...READER, step: '9' }] },
    });

    expect(
      await listAutoDelegations({ db: world.state.world.db, treeId: world.treeId }),
    ).toHaveLength(0);
    expect(JSON.stringify((await refusalsOf(world)).at(-1)?.payload)).toContain('1, 2, 3');
  });

  it('refuses a child that cites the plan in artifacts, and keeps the plan unconsumed', async () => {
    const world = await started();
    await autoTurnEndsWithBlock({ world, block: PLAN });
    const plan = await planOf(world);
    await say(world, 'outbox-user-2');

    await autoTurnEndsWithBlock({
      world,
      block: {
        action: 'delegate',
        requestId: 'r1',
        children: [{ ...READER, artifacts: [plan?.artifactId] }],
      },
    });

    expect(
      await listAutoDelegations({ db: world.state.world.db, treeId: world.treeId }),
    ).toHaveLength(0);
    expect(JSON.stringify((await refusalsOf(world)).at(-1)?.payload)).toContain('is your plan');
  });

  it('numbers a chain from the batch order when there is no plan', async () => {
    const world = await started();

    await autoTurnEndsWithBlock({
      world,
      block: {
        action: 'delegate',
        requestId: 'r1',
        children: [
          { ...READER, step: undefined },
          { ...READER, title: 'Read the ledger', step: undefined },
        ],
      },
    });

    const rows = await listAutoDelegations({ db: world.state.world.db, treeId: world.treeId });
    expect(rows.map((row) => row.request['step'])).toEqual(['1a', '1b']);
  });

  it('stamps the plan revision and the last change on a child of the plan', async () => {
    const world = await started();
    await autoTurnEndsWithBlock({ world, block: PLAN });
    const plan = await planOf(world);
    await say(world, 'outbox-user-2');
    await autoTurnEndsWithBlock({
      world,
      block: {
        action: 'plan',
        artifact: plan?.artifactId,
        revision: 1,
        patch: [{ op: 'drop', step: '3', reason: 'not needed' }],
      },
    });
    await say(world, 'outbox-user-3');

    await autoTurnEndsWithBlock({
      world,
      block: { action: 'delegate', requestId: 'r1', children: [READER] },
    });

    const rows = await listAutoDelegations({ db: world.state.world.db, treeId: world.treeId });
    expect(rows[0]?.request['planRevision']).toBe(2);
    expect(rows[0]?.request['planChange']).toBe('Plan v2: dropped 3 (not needed)');
  });

  it('refuses the batch when the plan moved between the read and the write', async () => {
    const world = await started();
    await autoTurnEndsWithBlock({ world, block: PLAN });
    const plan = await planOf(world);
    await approveAutoArtifact({
      db: world.state.world.db,
      artifactId: plan?.artifactId ?? brandId<ArtifactId>({ value: '' }),
      expectedRevision: 1,
    });
    await say(world, 'outbox-user-2');
    const moving = await planOf(world);
    if (moving === null) {
      throw new Error('the plan was expected');
    }
    const db = world.state.world.db;
    const original = db.transaction.bind(db);
    const guarded: string[] = [];
    Reflect.set(db, 'transaction', async (params: Parameters<typeof original>[0]) => {
      const isGuarded = params.statements.some((statement) =>
        statement.sql.includes('SELECT 1 FROM session_artifacts WHERE id = ? AND revision = ?'),
      );
      if (isGuarded && guarded.length === 0) {
        await patchLeadPlan({
          db,
          current: moving,
          plan: { approach: PLAN.approach, steps: [...PLAN.steps, step('4', ['3'])] },
          changes: [{ kind: 'added', id: '4' }],
          line: 'Added step 4.',
          nowMs: 1,
        });
      }
      const outcome = await original(params);
      if (isGuarded) {
        guarded.push(outcome.status);
      }
      return outcome;
    });

    await autoTurnEndsWithBlock({
      world,
      block: { action: 'delegate', requestId: 'r1', children: [WRITER] },
    });

    expect(
      await listAutoDelegations({ db: world.state.world.db, treeId: world.treeId }),
    ).toHaveLength(0);
    expect((await refusalsOf(world)).at(-1)?.payload).toMatchObject({
      code: 'artifact_unapproved',
    });
  });
});

describe('the plan the Lead reads', () => {
  it('teaches the plan while there is none, then prints the steps with their agents', async () => {
    const world = await started();
    expect(world.state.ports.autoTurns.at(-1)?.text).toContain('You have no plan');
    await autoTurnEndsWithBlock({ world, block: PLAN });
    const plan = await planOf(world);
    await approveAutoArtifact({
      db: world.state.world.db,
      artifactId: plan?.artifactId ?? brandId<ArtifactId>({ value: '' }),
      expectedRevision: 1,
    });
    await say(world, 'outbox-user-2');
    await autoTurnEndsWithBlock({
      world,
      block: { action: 'delegate', requestId: 'r1', children: [READER] },
    });
    await say(world, 'outbox-user-3');

    const text = world.state.ports.autoTurns.at(-1)?.text ?? '';

    expect(text).toContain('YOUR PLAN');
    expect(text).toContain('v1, approved.');
    expect(text).toContain('- 1 Step 1 of the credit retry: no agent yet');
    expect(text).toMatch(/- 2 Step 2 of the credit retry, after 1: \S+ scout/);
    expect(text).not.toContain('You have no plan');
  });
});

describe('a change of the plan', () => {
  const planAt = async (world: RuntimeWorld) => {
    await autoTurnEndsWithBlock({ world, block: PLAN });
    const plan = await planOf(world);
    if (plan === null) {
      throw new Error('the plan was expected');
    }
    return plan;
  };

  it('adds, splits and drops steps in one revision and says it in one line', async () => {
    const world = await started();
    const plan = await planAt(world);
    await say(world, 'outbox-user-2');

    await autoTurnEndsWithBlock({
      world,
      block: {
        action: 'plan',
        artifact: plan.artifactId,
        revision: 1,
        patch: [
          { op: 'split', step: '2', into: [step('2a'), step('2b')] },
          { op: 'drop', step: '3', reason: 'the relay needs no change' },
          { op: 'add', ...step('4', ['2b']) },
        ],
      },
    });

    const next = await planOf(world);
    expect(next?.revision).toBe(2);
    expect(next?.plan.steps.map((entry) => entry.id)).toEqual(['1', '2a', '2b', '4']);
    expect(world.state.ports.approvalNotes.at(-1)?.message).toBe(
      'Plan v2: split 2 into 2a and 2b, dropped 3 (the relay needs no change), added 4',
    );
    const revisions = await getArtifact({ db: world.state.world.db, artifactId: plan.artifactId });
    expect(revisions?.revision).toBe(2);
  });

  it('refuses a stale revision and keeps the old plan', async () => {
    const world = await started();
    const plan = await planAt(world);
    await say(world, 'outbox-user-2');
    await autoTurnEndsWithBlock({
      world,
      block: {
        action: 'plan',
        artifact: plan.artifactId,
        revision: 1,
        patch: [{ op: 'drop', step: '3', reason: 'not needed' }],
      },
    });
    await say(world, 'outbox-user-3');

    await autoTurnEndsWithBlock({
      world,
      block: {
        action: 'plan',
        artifact: plan.artifactId,
        revision: 1,
        patch: [{ op: 'drop', step: '2', reason: 'not needed' }],
      },
    });

    const next = await planOf(world);
    expect(next?.revision).toBe(2);
    expect(next?.plan.steps.map((entry) => entry.id)).toEqual(['1', '2']);
    expect(JSON.stringify((await refusalsOf(world)).at(-1)?.payload)).toContain('stale_revision');
  });

  it('refuses a patch of a plan that is not yours', async () => {
    const world = await started();
    await planAt(world);
    await say(world, 'outbox-user-2');

    await autoTurnEndsWithBlock({
      world,
      block: {
        action: 'plan',
        artifact: 'plan-northwind',
        revision: 1,
        patch: [{ op: 'drop', step: '3', reason: 'not needed' }],
      },
    });

    expect((await planOf(world))?.revision).toBe(1);
    expect(JSON.stringify((await refusalsOf(world)).at(-1)?.payload)).toContain('artifact_unknown');
  });

  it('keeps your approval when the change only drops, and asks again for an add', async () => {
    const world = await started();
    const plan = await planAt(world);
    await approveAutoArtifact({
      db: world.state.world.db,
      artifactId: plan.artifactId,
      expectedRevision: 1,
    });
    await say(world, 'outbox-user-2');
    await autoTurnEndsWithBlock({
      world,
      block: {
        action: 'plan',
        artifact: plan.artifactId,
        revision: 1,
        patch: [{ op: 'drop', step: '3', reason: 'not needed' }],
      },
    });
    expect(await planOf(world)).toMatchObject({ revision: 2, approval: 'approved' });
    await say(world, 'outbox-user-3');

    await autoTurnEndsWithBlock({
      world,
      block: {
        action: 'plan',
        artifact: plan.artifactId,
        revision: 2,
        patch: [{ op: 'add', ...step('5', ['2']) }],
      },
    });

    expect(await planOf(world)).toMatchObject({ revision: 3, approval: 'needs_approval' });
    const registered = await getAutoArtifact({
      db: world.state.world.db,
      artifactId: plan.artifactId,
    });
    expect(registered?.approvedRevision).toBe(2);
  });

  it('asks again when the change splits a step', async () => {
    const world = await started();
    const plan = await planAt(world);
    await approveAutoArtifact({
      db: world.state.world.db,
      artifactId: plan.artifactId,
      expectedRevision: 1,
    });
    await say(world, 'outbox-user-2');

    await autoTurnEndsWithBlock({
      world,
      block: {
        action: 'plan',
        artifact: plan.artifactId,
        revision: 1,
        patch: [
          {
            op: 'split',
            step: '3',
            into: [step('3a', ['2']), step('3b', ['3a'])],
          },
        ],
      },
    });

    expect(await planOf(world)).toMatchObject({ revision: 2, approval: 'needs_approval' });
  });

  it('never drops a step that has an agent', async () => {
    const world = await started();
    const plan = await planAt(world);
    await approveAutoArtifact({
      db: world.state.world.db,
      artifactId: plan.artifactId,
      expectedRevision: 1,
    });
    await say(world, 'outbox-user-2');
    await autoTurnEndsWithBlock({
      world,
      block: { action: 'delegate', requestId: 'r1', children: [READER] },
    });
    await say(world, 'outbox-user-3');

    await autoTurnEndsWithBlock({
      world,
      block: {
        action: 'plan',
        artifact: plan.artifactId,
        revision: 1,
        patch: [{ op: 'drop', step: '2', reason: 'changed my mind' }],
      },
    });

    expect((await planOf(world))?.revision).toBe(1);
    expect(JSON.stringify((await refusalsOf(world)).at(-1)?.payload)).toContain('has an agent');
  });

  it('drops a step after its agent settled, keeps the step as dropped and needs a reason', async () => {
    const world = await started();
    const plan = await planAt(world);
    await approveAutoArtifact({
      db: world.state.world.db,
      artifactId: plan.artifactId,
      expectedRevision: 1,
    });
    await say(world, 'outbox-user-2');
    await autoTurnEndsWithBlock({
      world,
      block: { action: 'delegate', requestId: 'r1', children: [WRITER] },
    });
    const turn = world.state.ports.childTurns[0];
    await childTurnEnds({
      world,
      index: 0,
      text: `Added the retry limit.\n<<step-done id="${turn?.childAgentId}">>`,
    });
    await say(world, 'outbox-user-3');

    await autoTurnEndsWithBlock({
      world,
      block: {
        action: 'plan',
        artifact: plan.artifactId,
        revision: 1,
        patch: [{ op: 'drop', step: '1', reason: ' ' }],
      },
    });

    expect((await planOf(world))?.revision).toBe(1);
    expect(JSON.stringify((await refusalsOf(world)).at(-1)?.payload)).toContain('needs a reason');

    await say(world, 'outbox-user-4');
    await autoTurnEndsWithBlock({
      world,
      block: {
        action: 'plan',
        artifact: plan.artifactId,
        revision: 1,
        patch: [{ op: 'drop', step: '1', reason: 'The user dropped the ledger change.' }],
      },
    });

    const after = await planOf(world);
    expect(after?.revision).toBe(2);
    expect(after?.plan.steps.map((entry) => entry.id)).toEqual(['2', '3']);
    expect(after?.plan.dropped).toEqual([
      {
        id: '1',
        title: 'Step 1 of the credit retry',
        reason: 'The user dropped the ledger change.',
      },
    ]);
  });
});
