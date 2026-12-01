import { describe, expect, it } from 'vitest';
import {
  getArtifact,
  getAutoArtifact,
  getAutoTree,
  listAutoDelegations,
  listAutoOutbox,
  writeArtifactRevision,
} from '@goodboy/db';
import { brandId, type ArtifactId } from '@goodboy/types';
import { batchInput, childInput, registerPlan, WORLD_NOW } from './testing/autoWorld';
import {
  autoBlockText,
  autoDelegates,
  autoTurnEnds,
  childTurnEnds,
  makeRuntimeWorld,
  type RuntimeWorld,
} from './testing/runtimeWorld';

const PLAN_ID = brandId<ArtifactId>({ value: 'plan-1' });

const CHANGE = 'follow the project guidelines and reuse the patterns used elsewhere';

type PhaseParams = {
  readonly phase: string;
};

const planWaitingWorld = async ({ phase }: PhaseParams): Promise<RuntimeWorld> => {
  const world = await makeRuntimeWorld({
    agentIds: ['agent-planner'],
    planIds: [{ id: 'plan-1', agentId: 'agent-planner' }],
  });
  const db = world.state.world.db;
  await world.state.world.scheduler.admit(
    batchInput({
      requestId: 'request-plan',
      children: [childInput({ key: 'plan', role: 'planner', agentId: 'agent-planner' })],
    }),
  );
  await registerPlan({
    world: world.state.world,
    id: 'plan-1',
    agentId: 'agent-planner',
    delegationId: 'delegation-plan',
  });
  await db.execute(
    `UPDATE auto_delegations SET state = 'settled', outcome = 'completed', settled_at = ? WHERE id = 'delegation-plan'`,
    [WORLD_NOW],
  );
  await db.execute(`UPDATE auto_artifacts SET approval_state = 'needs_approval'`);
  await db.execute(
    `UPDATE auto_trees SET phase = ?, is_yield_requested = 0, turn_delegate_calls = 0`,
    [phase],
  );
  return world;
};

type SayParams = {
  readonly world: RuntimeWorld;
  readonly text: string;
};

const say = async ({ world, text }: SayParams): Promise<string> => {
  world.state.world.clock.advance({ ms: 1_000 });
  const outcome = await world.runtime.say({ treeId: world.treeId, text, origin: 'operator' });
  await world.runtime.settled();
  if (outcome.kind !== 'queued') {
    throw new Error('the message was lost');
  }
  return outcome.rowId;
};

type PlanParams = {
  readonly content: string;
};

const newPlan = ({ content }: PlanParams): string =>
  `Here is the new plan.\n<<artifact v=1 kind=plan>>\n${JSON.stringify({
    title: 'Plan for notify-relay',
    format: 'markdown',
    content,
  })}\n<</artifact>>\n<<step-done id="agent-planner">>`;

type ApproveParams = {
  readonly message: string;
  readonly revision?: number;
};

const approveText = ({ message, revision = 1 }: ApproveParams): string =>
  `I approve it for you.\n\n${autoBlockText({
    action: 'approve',
    artifact: 'plan-1',
    revision,
    message,
  })}`;

const planOf = async ({ world }: { readonly world: RuntimeWorld }) =>
  getAutoArtifact({ db: world.state.world.db, artifactId: PLAN_ID });

describe('a message to the Lead while its plan waits for approval', () => {
  it.each(['done', 'answering', 'waiting', 'merging'])(
    'starts the Lead at once and tells it a plan waits, with no order to revise (%s)',
    async (phase) => {
      const world = await planWaitingWorld({ phase });

      const rowId = await say({ world, text: CHANGE });

      const turn = world.state.ports.autoTurns.at(-1);
      expect(world.state.ports.autoTurns).toHaveLength(1);
      expect(turn?.text).toContain(CHANGE);
      expect(turn?.text).toContain(`message id: ${rowId}`);
      expect(turn?.text).toContain("a plan waits for the user's approval: plan-1 v1");
      expect(turn?.text).toContain(
        `{"action":"approve","artifact":"plan-1","revision":1,"message":"${rowId}"}`,
      );
      expect(turn?.text).not.toContain('delegate one child');
      expect(turn?.text).not.toContain('this asks for changes');
      expect(world.errors).toEqual([]);
    },
  );

  it('opens no revise when the owner asks a question, and the plan stays approvable', async () => {
    const world = await planWaitingWorld({ phase: 'done' });
    await say({ world, text: "I can't see it, how do I approve it?" });

    await autoTurnEnds({ world, text: 'The plan is above the composer. Press Approve there.' });

    const delegations = await listAutoDelegations({
      db: world.state.world.db,
      treeId: world.treeId,
    });
    expect(delegations.filter((delegation) => delegation.reviseOf !== null)).toEqual([]);
    expect(await planOf({ world })).toMatchObject({
      approvalState: 'needs_approval',
      openReviseDelegationId: null,
    });
    const rows = await listAutoOutbox({ db: world.state.world.db, treeId: world.treeId });
    const user = rows.find((row) => row.kind === 'user');
    expect(user?.payload).toMatchObject({
      facts: { explicitChange: null, waitingPlan: { artifactId: 'plan-1', revision: 1 } },
    });
  });

  it('approves the plan on the owner word, shows the line, and wakes the Lead to start work', async () => {
    const world = await planWaitingWorld({ phase: 'done' });
    const rowId = await say({ world, text: 'go, run it yourself' });

    await autoTurnEnds({ world, text: approveText({ message: rowId }) });

    expect(await planOf({ world })).toMatchObject({
      approvalState: 'approved',
      approvedRevision: 1,
      openReviseDelegationId: null,
    });
    expect(world.state.ports.approvalNotes).toEqual([
      expect.objectContaining({ message: 'Approved v1 from your message' }),
    ]);
    expect(world.state.ports.autoTurns).toHaveLength(2);
    expect(world.state.ports.autoTurns.at(-1)?.text).toContain(
      `told you in message ${rowId} to approve plan plan-1 v1`,
    );
    expect(world.errors).toEqual([]);
  });

  it('refuses an approve that cites no owner message, and the Lead sees why in its next turn', async () => {
    const world = await planWaitingWorld({ phase: 'done' });
    await say({ world, text: 'what does step two do?' });

    await autoTurnEnds({ world, text: approveText({ message: 'invented-id' }) });

    expect(await planOf({ world })).toMatchObject({ approvalState: 'needs_approval' });
    expect(world.state.ports.approvalNotes).toEqual([]);
    expect(world.state.ports.autoTurns).toHaveLength(2);
    expect(world.state.ports.autoTurns.at(-1)?.text).toContain('REFUSED, NOT DONE');
    expect(world.state.ports.autoTurns.at(-1)?.text).toContain('approval_refused');
  });

  it('refuses an approve that cites an older message than the latest the owner wrote', async () => {
    const world = await planWaitingWorld({ phase: 'deciding' });
    const first = await say({ world, text: 'go' });
    await say({ world, text: 'wait, one question first' });
    await world.state.world.db.execute(`UPDATE auto_trees SET phase = 'answering'`);
    await world.runtime.drive(world.treeId);
    await world.runtime.settled();

    await autoTurnEnds({ world, text: approveText({ message: first }) });

    expect(await planOf({ world })).toMatchObject({ approvalState: 'needs_approval' });
  });

  it('lets the Lead revise when the owner asks for a change in words', async () => {
    const world = await planWaitingWorld({ phase: 'done' });
    const rowId = await say({ world, text: CHANGE });

    await autoDelegates({
      world,
      spec: {
        children: [
          {
            reason: 'the user asked for changes to the plan',
            revises: { artifactId: 'plan-1', expectedRevision: 1 },
            changeFrom: [rowId],
            task: 'follow the guidelines',
          },
        ],
      },
    });
    await autoTurnEnds({ world });
    await childTurnEnds({
      world,
      index: 0,
      text: newPlan({ content: '# Plan v2 with the guidelines\n' }),
    });

    expect((await getArtifact({ db: world.state.world.db, artifactId: PLAN_ID }))?.revision).toBe(
      2,
    );
    await autoTurnEnds({ world });
    await say({ world, text: 'one more change' });
    expect(world.state.ports.autoTurns.at(-1)?.text).toContain(
      "a plan waits for the user's approval: plan-1 v2",
    );
  });

  it('makes plan v2 from a replan that names the plan by id only and gives no reason', async () => {
    const world = await planWaitingWorld({ phase: 'done' });
    const rowId = await say({ world, text: CHANGE });

    await autoDelegates({
      world,
      spec: {
        children: [
          {
            role: 'planner',
            revises: 'plan-1',
            changeFrom: [rowId],
            task: 'write a new plan with everything we said',
          },
        ],
      },
    });
    await autoTurnEnds({ world });
    await childTurnEnds({
      world,
      index: 0,
      text: newPlan({ content: '# Plan v2 from the conversation\n' }),
    });

    expect((await getArtifact({ db: world.state.world.db, artifactId: PLAN_ID }))?.revision).toBe(
      2,
    );
    expect(world.errors).toEqual([]);
  });

  it('publishes no new version when a revise writes the plan it was given', async () => {
    const world = await planWaitingWorld({ phase: 'done' });
    const rowId = await say({ world, text: CHANGE });
    const base = await getArtifact({ db: world.state.world.db, artifactId: PLAN_ID });

    await autoDelegates({
      world,
      spec: {
        children: [
          {
            reason: 'republish identical',
            revises: { artifactId: 'plan-1', expectedRevision: 1 },
            changeFrom: [rowId],
            task: 'republish identical',
          },
        ],
      },
    });
    await autoTurnEnds({ world });
    await childTurnEnds({ world, index: 0, text: newPlan({ content: base?.sourceText ?? '' }) });

    expect((await getArtifact({ db: world.state.world.db, artifactId: PLAN_ID }))?.revision).toBe(
      1,
    );
    expect(await planOf({ world })).toMatchObject({
      approvalState: 'needs_approval',
      openReviseDelegationId: null,
    });
  });

  it('waits while the Lead is working, as any message does', async () => {
    const world = await planWaitingWorld({ phase: 'deciding' });

    await say({ world, text: CHANGE });

    expect(world.state.ports.autoTurns).toHaveLength(0);
    const rows = await listAutoOutbox({ db: world.state.world.db, treeId: world.treeId });
    expect(rows.filter((row) => row.kind === 'user').map((row) => row.state)).toEqual(['pending']);
  });

  it('drops the waiting plan fact for v1 when v2 landed before the Lead read it', async () => {
    const world = await planWaitingWorld({ phase: 'deciding' });
    await say({ world, text: CHANGE });
    const edit = await writeArtifactRevision({
      db: world.state.world.db,
      artifactId: PLAN_ID,
      expectedRevision: 1,
      author: 'user',
      title: 'Plan for notify-relay',
      sourceText: '# Plan edited by hand\n',
      metadata: {},
      nowMs: WORLD_NOW,
    });
    expect(edit.kind).toBe('saved');

    await world.state.world.db.execute(`UPDATE auto_trees SET phase = 'answering'`);
    await world.runtime.drive(world.treeId);
    await world.runtime.settled();

    const text = world.state.ports.autoTurns.at(-1)?.text ?? '';
    expect(text).toContain(CHANGE);
    expect(text).not.toContain("a plan waits for the user's approval: plan-1 v1");
  });
});

describe('a start the plan gate refused', () => {
  it('reaches the Lead as a refusal before it can go idle, so it can approve and start', async () => {
    const world = await planWaitingWorld({ phase: 'done' });
    await say({ world, text: 'start an implementer with what I wrote' });

    await autoTurnEnds({
      world,
      text: `I started an implementer.\n\n${autoBlockText({
        action: 'delegate',
        requestId: 'start-impl',
        children: [
          {
            role: 'implementer',
            title: 'Build the plan',
            task: 'Implement plan-1.',
            reason: 'The owner asked for it.',
            mount: 'mount-ledger-core',
            artifacts: ['plan-1'],
          },
        ],
      })}`,
    });

    const delegations = await listAutoDelegations({
      db: world.state.world.db,
      treeId: world.treeId,
    });
    expect(delegations.filter((delegation) => delegation.role === 'implementer')).toEqual([]);
    expect(world.state.ports.autoTurns).toHaveLength(2);
    const next = world.state.ports.autoTurns.at(-1)?.text ?? '';
    expect(next).toContain('REFUSED, NOT DONE');
    expect(next).toContain('your delegate block was not started (artifact_unapproved)');
    expect(next).toContain('tell them now that it did not');
    expect((await getAutoTree({ db: world.state.world.db, treeId: world.treeId }))?.phase).toBe(
      'deciding',
    );
  });
});
