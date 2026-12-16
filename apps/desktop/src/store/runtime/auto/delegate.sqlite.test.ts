import { describe, expect, it } from 'vitest';
import {
  getAutoDelegation,
  getAutoTree,
  listAutoDelegations,
  listAutoReservations,
} from '@goodboy/db';
import { AUTO_SEED_ROOT } from '@goodboy/db/test-helpers/auto-seeds';
import type { Candidate } from '@goodboy/core/providers';
import {
  brandId,
  type AgentId,
  type AutoDelegationId,
  type AutoRequestId,
  type WorkspaceId,
} from '@goodboy/types';
import { isRecord } from '@goodboy/types/helpers';
import { writeRunGuidance } from '../runGuidance/writeRunGuidance';
import { delegationReceipt } from './delegationReceipt';
import { runAutoCommand } from './runAutoCommand';
import type { AgentCommand, RoutingOutcome } from './ports';
import { makeAutoWorld, secondScheduler, WORLD_TREE, type AutoWorld } from './testing/autoWorld';
import { makeFakePorts, WORLD_GRANT, type FakePorts } from './testing/fakePorts';
import type { AgentVerbContext } from './verbContext';

type Setup = Readonly<{
  world: AutoWorld;
  ports: FakePorts;
  ctx: AgentVerbContext;
}>;

const setup = async (): Promise<Setup> => {
  const world = await makeAutoWorld();
  const ports = makeFakePorts();
  return {
    world,
    ports,
    ctx: { db: world.db, scheduler: world.scheduler, ports, now: world.clock.now },
  };
};

const delegateCommand = (spec: unknown, requestId = 'request-1'): AgentCommand => ({
  verb: 'delegate',
  args: { 'request-id': requestId, spec: JSON.stringify(spec) },
  grant: WORLD_GRANT,
});

const run = (setupResult: Setup, command: AgentCommand) =>
  runAutoCommand({ ctx: setupResult.ctx, command });

const scoutAndImplementer = {
  children: [
    { role: 'scout', task: 'find the ledger export callers', reason: 'read only search' },
    {
      role: 'implementer',
      task: 'add the export to ledger-core',
      reason: 'a change to the code',
      mount: 'mount-ledger-core',
    },
  ],
};

describe('the delegate command', () => {
  it('accepts a batch, captures each mount and answers with a receipt', async () => {
    const state = await setup();
    const outcome = await run(state, delegateCommand(scoutAndImplementer));
    expect(outcome.isOk).toBe(true);
    expect(outcome.data).toMatchObject({
      accepted: true,
      replayed: false,
      requestId: 'request-1',
      delegations: [
        {
          role: 'scout',
          state: 'accepted',
          model: 'sonnet',
          mountId: 'mount-ledger-core',
        },
        {
          role: 'implementer',
          state: 'accepted',
          routingReason: expect.stringContaining('mid tier'),
        },
      ],
    });
    const rows = await listAutoDelegations({ db: state.world.db, treeId: WORLD_TREE });
    expect(rows.map((row) => row.role)).toEqual(['scout', 'implementer']);
    expect(rows[1]?.target).toMatchObject({
      mountId: 'mount-ledger-core',
      mountRevision: 3,
      worktreePath: '/work/harborline/ledger-core',
      mountSource: 'named',
    });
    expect(rows[0]?.target).toMatchObject({ mountSource: 'primary' });
    const kickoff = String(rows[1]?.request['kickoff']);
    expect(kickoff).toContain('The Lead started you and reads your report.');
    expect(kickoff).toContain(`<<step-done id="${rows[1]?.childAgentId}">>`);
    expect(kickoff).toContain('add the export to ledger-core');
    const tree = await getAutoTree({ db: state.world.db, treeId: WORLD_TREE });
    expect(tree).toMatchObject({ phase: 'delegating', isYieldRequested: true });
    expect(await listAutoReservations({ db: state.world.db, treeId: WORLD_TREE })).toHaveLength(2);
  });

  it('returns the same receipt for the same request and starts nothing twice', async () => {
    const state = await setup();
    await run(state, delegateCommand(scoutAndImplementer));
    const second = await run(state, delegateCommand(scoutAndImplementer));
    const rows = await listAutoDelegations({ db: state.world.db, treeId: WORLD_TREE });
    expect(second.isOk).toBe(true);
    expect(second.data).toMatchObject({ replayed: true, batchId: rows[0]?.batchId });
    expect(rows).toHaveLength(2);
  });

  it('never refuses a reused request id as a conflict: the spec gets an id of its own', async () => {
    const state = await setup();
    await run(state, delegateCommand(scoutAndImplementer));
    const other = { children: [{ role: 'scout', task: 'something else', reason: 'why' }] };
    const second = await run(state, delegateCommand(other));
    expect(second.code).not.toBe('request_conflict');
    expect(second.code).toBe('already_yielded');
    const rows = await listAutoDelegations({ db: state.world.db, treeId: WORLD_TREE });
    expect(rows).toHaveLength(2);
  });

  it('admits a writer that names no mount on the only mount of the session', async () => {
    const state = await setup();
    state.ports.setMounts([
      (await state.ports.loadMounts({ sessionId: WORLD_GRANT.sessionId }))[0]!,
    ]);
    const outcome = await run(
      state,
      delegateCommand({
        children: [{ role: 'implementer', task: 'change it', reason: 'a code change' }],
      }),
    );
    expect(outcome.isOk).toBe(true);
    const rows = await listAutoDelegations({ db: state.world.db, treeId: WORLD_TREE });
    expect(rows[0]?.target).toMatchObject({ mountId: 'mount-ledger-core', mountSource: 'only' });
  });

  it('refuses a writer that names no mount among two, lists the choices and writes nothing', async () => {
    const state = await setup();
    const outcome = await run(
      state,
      delegateCommand({
        children: [{ role: 'implementer', task: 'change it', reason: 'a code change' }],
      }),
    );
    expect(outcome).toMatchObject({ isOk: false, code: 'mount_ambiguous' });
    expect(outcome.error).toContain('mount-ledger-core');
    expect(outcome.error).toContain('mount-notify-relay');
    expect(await listAutoDelegations({ db: state.world.db, treeId: WORLD_TREE })).toHaveLength(0);
    expect(await getAutoTree({ db: state.world.db, treeId: WORLD_TREE })).toMatchObject({
      phase: 'deciding',
      isYieldRequested: false,
    });
  });

  it('refuses a mount that was deleted before admission and never writes on another one', async () => {
    const state = await setup();
    state.ports.setMounts([
      {
        ...(await state.ports.loadMounts({ sessionId: WORLD_GRANT.sessionId }))[0]!,
        isAttached: false,
      },
    ]);
    const outcome = await run(
      state,
      delegateCommand({
        children: [
          {
            role: 'implementer',
            task: 'change it',
            reason: 'a code change',
            mount: 'mount-ledger-core',
          },
        ],
      }),
    );
    expect(outcome).toMatchObject({ isOk: false, code: 'mount_missing' });
    expect(await listAutoDelegations({ db: state.world.db, treeId: WORLD_TREE })).toHaveLength(0);
  });

  it('refuses a Rewriter before any agent exists, naming what to do instead', async () => {
    const state = await setup();
    const outcome = await run(
      state,
      delegateCommand({
        children: [
          {
            role: 'rewriter',
            task: 'squash the fixup commits of ledger-core',
            reason: 'tidy the history',
            mount: 'mount-ledger-core',
          },
        ],
      }),
    );
    expect(outcome).toMatchObject({ isOk: false, code: 'spec_invalid' });
    expect(JSON.stringify(outcome)).toContain('History flow');
    expect(JSON.stringify(outcome)).toContain('implementer with');
    expect(JSON.stringify(outcome)).toContain('force');
    expect(JSON.stringify(outcome)).toContain('backup');
    expect(JSON.stringify(outcome)).not.toContain('Tell the user to rewrite');
    expect(await listAutoDelegations({ db: state.world.db, treeId: WORLD_TREE })).toHaveLength(0);
    expect(state.ports.ensuredChildren).toHaveLength(0);
  });

  it('refuses a Rewriter that also needs a shell with the History refusal first', async () => {
    const state = await setup();
    const outcome = await run(
      state,
      delegateCommand({
        children: [
          {
            role: 'rewriter',
            task: 'Run git rebase on ledger-core and squash the fixup commits.',
            reason: 'tidy the history',
            mount: 'mount-ledger-core',
          },
        ],
      }),
    );
    expect(outcome).toMatchObject({ isOk: false, code: 'spec_invalid' });
    expect(JSON.stringify(outcome)).toContain('History flow');
    expect(await listAutoDelegations({ db: state.world.db, treeId: WORLD_TREE })).toHaveLength(0);
  });

  it('admits a Scribe and a CI fixer as writers on the mount they name', async () => {
    const state = await setup();
    const outcome = await run(
      state,
      delegateCommand({
        children: ['scribe', 'ci-fixer'].map((role) => ({
          role,
          task: `${role} work on ledger-core`,
          reason: 'the role for this work',
          mount: 'mount-ledger-core',
        })),
      }),
    );
    expect(outcome.isOk).toBe(true);
    const rows = await listAutoDelegations({ db: state.world.db, treeId: WORLD_TREE });
    expect(rows.map((row) => row.role)).toEqual(['scribe', 'ci-fixer']);
    for (const row of rows) {
      expect(row.target).toMatchObject({ mountId: 'mount-ledger-core', mountSource: 'named' });
      expect(String(row.request['kickoff'])).toContain('You change files, only in the mount');
    }
    expect(String(rows[0]?.request['kickoff'])).toContain('<<pr-title>>');
  });

  it('starts a reader without a mount on the captured primary mount', async () => {
    const state = await setup();
    await run(
      state,
      delegateCommand({ children: [{ role: 'reviewer', task: 'review it', reason: 'a review' }] }),
    );
    const rows = await listAutoDelegations({ db: state.world.db, treeId: WORLD_TREE });
    expect(rows[0]?.target).toMatchObject({ mountId: 'mount-ledger-core', mountSource: 'primary' });
  });

  it('refuses a planner asked to judge each commit of a range, which only git can list', async () => {
    const state = await setup();
    const refused = await run(
      state,
      delegateCommand({
        children: [
          {
            role: 'planner',
            task: 'Check each commit in `a1b2c3d4e..HEAD`: does its subject match its diff?',
            reason: 'an audit of the history',
          },
        ],
      }),
    );
    expect(refused).toMatchObject({ isOk: false, code: 'role_lacks_shell' });
    expect(await listAutoDelegations({ db: state.world.db, treeId: WORLD_TREE })).toHaveLength(0);
  });

  it('refuses a read only role for a task that runs commands, then admits the reroute to a writer', async () => {
    const state = await setup();
    const task = 'Run git log and git ls-remote on ledger-core and compare the heads.';
    const refused = await run(
      state,
      delegateCommand({
        children: [{ role: 'investigator', task, reason: 'a check of the branch' }],
      }),
    );
    expect(refused).toMatchObject({ isOk: false, code: 'role_lacks_shell' });
    expect(await listAutoDelegations({ db: state.world.db, treeId: WORLD_TREE })).toHaveLength(0);
    const rerouted = await run(
      state,
      delegateCommand(
        {
          children: [
            {
              role: 'implementer',
              task: `${task} Read only: change nothing.`,
              reason: 'the check runs git, which needs a shell',
              mount: 'mount-ledger-core',
            },
          ],
        },
        'request-2',
      ),
    );
    expect(rerouted).toMatchObject({ isOk: true });
    const rows = await listAutoDelegations({ db: state.world.db, treeId: WORLD_TREE });
    expect(rows.map((row) => row.role)).toEqual(['implementer']);
  });

  it('refuses an implementer once when a tester fits, then admits it with a roleReason', async () => {
    const state = await setup();
    const child = {
      role: 'implementer',
      title: 'Add tests for the retry cap',
      task: 'Add tests for the retry cap of ledger-core: zero, one and the cap.',
      reason: 'tests in the branch',
      mount: 'mount-ledger-core',
    };
    const refused = await run(state, delegateCommand({ children: [child] }));
    expect(refused).toMatchObject({ isOk: false, code: 'role_narrower' });
    expect(refused.error).toContain('This task asks for tests: a tester fits.');
    expect(refused.error).toContain('"roleReason"');
    expect(await listAutoDelegations({ db: state.world.db, treeId: WORLD_TREE })).toHaveLength(0);
    const kept = await run(
      state,
      delegateCommand(
        {
          children: [
            { ...child, roleReason: 'The cap needs a code change before it can be tested.' },
          ],
        },
        'request-2',
      ),
    );
    expect(kept).toMatchObject({ isOk: true });
    const rows = await listAutoDelegations({ db: state.world.db, treeId: WORLD_TREE });
    expect(rows.map((row) => row.role)).toEqual(['implementer']);
    expect(rows[0]?.request).toMatchObject({
      roleFit: 'tester',
      roleReason: 'The cap needs a code change before it can be tested.',
    });
  });

  it('refuses history work on an implementer and names the git agent', async () => {
    const state = await setup();
    const outcome = await run(
      state,
      delegateCommand({
        children: [
          {
            role: 'implementer',
            title: 'Regroup the branch history',
            task: 'Regroup the commits of ledger-core into four clusters.',
            reason: 'a history rewrite',
            mount: 'mount-ledger-core',
          },
        ],
      }),
    );
    expect(outcome).toMatchObject({ isOk: false });
    expect(JSON.stringify(outcome)).toMatch(/git/i);
  });

  it('admits history work on the git agent', async () => {
    const state = await setup();
    const outcome = await run(
      state,
      delegateCommand({
        children: [
          {
            role: 'git',
            title: 'Regroup the branch history',
            task: 'Regroup the commits of ledger-core into four clusters.',
            reason: 'a history rewrite',
            mount: 'mount-ledger-core',
          },
        ],
      }),
    );
    expect(outcome).toMatchObject({ isOk: true });
  });

  it('refuses an investigator asked for outputs only git gives', async () => {
    const state = await setup();
    const refused = await run(
      state,
      delegateCommand({
        children: [
          {
            role: 'investigator',
            task: 'List the files of each commit on ledger-core and say whether the remote branch exists.',
            reason: 'facts of the branch',
          },
        ],
      }),
    );
    expect(refused).toMatchObject({ isOk: false, code: 'role_lacks_shell' });
    expect(refused.error).not.toContain('rewriter');
  });

  it('admits a planner whose task forbids the commands it names', async () => {
    const state = await setup();
    const outcome = await run(
      state,
      delegateCommand({
        children: [
          {
            role: 'planner',
            task: 'Plan the ledger-core export. No yarn install (no node_modules in this folder), never run git push, do not commit.',
            reason: 'a plan before the change',
          },
        ],
      }),
    );
    expect(outcome.isOk).toBe(true);
    expect(await listAutoDelegations({ db: state.world.db, treeId: WORLD_TREE })).toHaveLength(1);
  });

  it('still refuses a planner asked to run the tests, and quotes the phrase that matched', async () => {
    const state = await setup();
    const refused = await run(
      state,
      delegateCommand({
        children: [
          {
            role: 'planner',
            task: 'No yarn install. Run pnpm test and plan the fix from the failures.',
            reason: 'a plan from the failures',
          },
        ],
      }),
    );
    expect(refused).toMatchObject({ isOk: false, code: 'role_lacks_shell' });
    expect(refused.error).toContain('The task matched: `Run pnpm test`.');
    expect(refused.error).not.toContain('yarn install`');
  });

  it('starts a child that names facts without being a scout, and drops them', async () => {
    const state = await setup();
    const facts = await run(
      state,
      delegateCommand({
        children: [
          {
            role: 'reviewer',
            task: 'Review the open pull request of ledger-core.',
            reason: 'a review',
            facts: ['mount-ledger-core'],
          },
        ],
      }),
    );
    expect(facts).toMatchObject({ isOk: true });
  });

  it('names the field to drop when publish or forQuestion go to a role that cannot take them', async () => {
    const state = await setup();
    const publish = await run(
      state,
      delegateCommand(
        {
          children: [
            {
              role: 'investigator',
              task: 'Explain the ledger total.',
              reason: 'a diagnosis',
              publish: { mode: 'push' },
            },
          ],
        },
        'request-2',
      ),
    );
    expect(publish.error).toContain(
      'Drop "publish" from this investigator child, or send it to an implementer. Nothing was started',
    );
    const question = await run(
      state,
      delegateCommand(
        {
          children: [
            {
              role: 'reviewer',
              task: 'Answer the question.',
              reason: 'a substep',
              forQuestion: 'question-1',
            },
          ],
        },
        'request-3',
      ),
    );
    expect(question.error).toContain(
      '"forQuestion" is for a scout or an investigator, and this child is reviewer. Change "role" or drop "forQuestion". Nothing was started',
    );
  });

  it('keeps a read only role for a task that only reads', async () => {
    const state = await setup();
    const outcome = await run(
      state,
      delegateCommand({
        children: [
          {
            role: 'investigator',
            task: 'Explain why the ledger total is off by one in the export.',
            reason: 'a diagnosis',
          },
        ],
      }),
    );
    expect(outcome.isOk).toBe(true);
  });

  it('refuses a role outside the closed list and a spec that is not json', async () => {
    const state = await setup();
    const role = await run(
      state,
      delegateCommand({ children: [{ role: 'generic', task: 'x', reason: 'y' }] }),
    );
    expect(role).toMatchObject({ isOk: false, code: 'role_unknown' });
    const broken = await run(state, {
      verb: 'delegate',
      args: { 'request-id': 'request-2', spec: 'not json' },
      grant: { ...WORLD_GRANT, runId: 'run-later' },
    });
    expect(broken).toMatchObject({ isOk: false, code: 'spec_invalid' });
  });

  it('admits the seventh delegate call of one turn', async () => {
    const state = await setup();
    await state.world.db.execute('UPDATE auto_trees SET turn_delegate_calls = 6 WHERE id = ?', [
      WORLD_TREE,
    ]);
    const outcome = await run(state, delegateCommand(scoutAndImplementer));
    expect(outcome.isOk).toBe(true);
    expect(await listAutoDelegations({ db: state.world.db, treeId: WORLD_TREE })).toHaveLength(2);
  });

  it('still admits work after eleven refused calls in the conversation', async () => {
    const state = await setup();
    const refused = { children: [{ role: 'generic', task: 'x', reason: 'y' }] };
    for (const index of Array.from({ length: 11 }, (_, at) => at)) {
      const outcome = await run(state, {
        ...delegateCommand(refused, `request-refused-${index}`),
        grant: { ...WORLD_GRANT, runId: `run-earlier-${index}` },
      });
      expect(outcome).toMatchObject({ isOk: false, code: 'role_unknown' });
    }
    const outcome = await run(state, delegateCommand(scoutAndImplementer));
    expect(outcome.isOk).toBe(true);
    expect(await listAutoDelegations({ db: state.world.db, treeId: WORLD_TREE })).toHaveLength(2);
  });

  it('refuses a batch whose model cannot be resolved', async () => {
    const state = await setup();
    state.ports.setRouting({ kind: 'blocked', code: 'no_provider', message: 'no model is on' });
    const outcome = await run(state, delegateCommand(scoutAndImplementer));
    expect(outcome).toMatchObject({ isOk: false, code: 'no_provider' });
    expect(await listAutoDelegations({ db: state.world.db, treeId: WORLD_TREE })).toHaveLength(0);
  });

  it('refuses a second batch in the same turn because the turn already yielded', async () => {
    const state = await setup();
    await run(state, delegateCommand(scoutAndImplementer));
    const again = await run(
      state,
      delegateCommand({ children: [{ role: 'scout', task: 'more', reason: 'why' }] }, 'request-2'),
    );
    expect(again).toMatchObject({ isOk: false, code: 'already_yielded' });
  });

  it('admits six children in one batch, all queued until they start', async () => {
    const state = await setup();
    const outcome = await run(
      state,
      delegateCommand({
        children: Array.from({ length: 6 }, (_, index) => ({
          role: 'scout',
          task: `look at area ${index}`,
          reason: 'read only search',
        })),
      }),
    );
    expect(outcome.isOk).toBe(true);
    const rows = await listAutoDelegations({ db: state.world.db, treeId: WORLD_TREE });
    expect(rows.map((row) => row.state)).toEqual(Array.from({ length: 6 }, () => 'accepted'));
  });

  it('leaves a window that does not own the tree out', async () => {
    const state = await setup();
    const other = secondScheduler({ world: state.world });
    const outcome = await runAutoCommand({
      ctx: { ...state.ctx, scheduler: other },
      command: delegateCommand(scoutAndImplementer),
    });
    expect(outcome).toMatchObject({ isOk: false, code: 'not_owner' });
    expect(await listAutoDelegations({ db: state.world.db, treeId: WORLD_TREE })).toHaveLength(0);
  });

  it('refuses to finish while agents are still open', async () => {
    const state = await setup();
    await run(state, delegateCommand(scoutAndImplementer));
    const outcome = await run(state, { verb: 'finish', args: {}, grant: WORLD_GRANT });
    expect(outcome).toMatchObject({ isOk: false, code: 'tree_busy' });
    const rows = await listAutoDelegations({ db: state.world.db, treeId: WORLD_TREE });
    expect(rows).toHaveLength(2);
    expect(
      await getAutoDelegation({
        db: state.world.db,
        delegationId: brandId<AutoDelegationId>({ value: rows[0]?.id ?? '' }),
      }),
    ).not.toBeNull();
  });

  it('lets a conversation with no open agents finish', async () => {
    const state = await setup();
    const outcome = await run(state, { verb: 'finish', args: {}, grant: WORLD_GRANT });
    expect(outcome).toMatchObject({ isOk: true, data: { finished: true } });
  });
});

describe('the guidance of the run in the brief of a child', () => {
  const GUIDANCE = 'Keep every change inside ledger-core.';

  it('puts the guidance of the Auto root before the task of every child', async () => {
    const state = await setup();
    await writeRunGuidance({
      db: state.world.db,
      workspaceId: brandId<WorkspaceId>({ value: 'workspace-harborline' }),
      agentId: AUTO_SEED_ROOT,
      text: GUIDANCE,
    });

    await run(state, delegateCommand(scoutAndImplementer));

    const rows = await listAutoDelegations({ db: state.world.db, treeId: WORLD_TREE });
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      const kickoff = String(row.request['kickoff']);
      expect(kickoff).toContain(`**Guidance**\n${GUIDANCE}\n\n**Task** `);
    }
  });

  it('leaves the brief of a run without guidance as it was', async () => {
    const state = await setup();

    await run(state, delegateCommand(scoutAndImplementer));

    const rows = await listAutoDelegations({ db: state.world.db, treeId: WORLD_TREE });
    for (const row of rows) {
      expect(String(row.request['kickoff'])).not.toContain('**Guidance**');
    }
  });

  it('ignores the guidance of another agent of the workspace', async () => {
    const state = await setup();
    await writeRunGuidance({
      db: state.world.db,
      workspaceId: brandId<WorkspaceId>({ value: 'workspace-harborline' }),
      agentId: brandId<AgentId>({ value: 'agent-notify-relay' }),
      text: GUIDANCE,
    });

    await run(state, delegateCommand(scoutAndImplementer));

    const rows = await listAutoDelegations({ db: state.world.db, treeId: WORLD_TREE });
    for (const row of rows) {
      expect(String(row.request['kickoff'])).not.toContain(GUIDANCE);
    }
  });
});

type CandidateRowParams = {
  readonly provider: Candidate['provider'];
  readonly model: string;
  readonly order: number;
  readonly cause?: Candidate['cause'];
};

const candidateRow = ({ provider, model, order, cause = null }: CandidateRowParams): Candidate => ({
  provider,
  model,
  effort: 'medium',
  rung: 'standard',
  isLighter: false,
  order,
  family: provider === 'codex' ? 'gpt' : 'claude',
  room: { usedPercent: 20 * order, isEstimated: provider !== 'anthropic' },
  load: order,
  price: { inputPerMtok: 3, outputPerMtok: 15 },
  cause,
});

const WEIGHED: ReadonlyArray<Candidate> = [
  candidateRow({ provider: 'anthropic', model: 'sonnet-5.5', order: 1 }),
  candidateRow({ provider: 'cursor', model: 'auto', order: 2, cause: 'writer' }),
  candidateRow({ provider: 'codex', model: 'gpt-6.1-sol', order: 3 }),
];

const LEAD_PICK: Extract<RoutingOutcome, { kind: 'ready' }> = {
  kind: 'ready',
  provider: 'codex',
  model: 'gpt-6.1-sol',
  effort: 'medium',
  reason: 'Codex has the most room left.',
  proposal: 'kept',
  source: 'lead',
  cause: null,
  candidates: WEIGHED,
};

const pickedScout = {
  children: [
    {
      role: 'scout',
      task: 'find the retry cap in payments-api',
      reason: 'read only search',
      provider: 'codex',
      model: 'gpt-6.1-sol',
      modelReason: 'Codex has the most room left.',
    },
  ],
};

const RECEIPT_KEYS = [
  'childAgentId',
  'delegationId',
  'effort',
  'model',
  'mountId',
  'proposal',
  'provider',
  'role',
  'routingReason',
  'state',
  'weight',
];

describe('the routing a helper keeps', () => {
  it("stores the Lead's pick, its own words, the source and the candidates it weighed", async () => {
    const state = await setup();
    state.ports.setRouting(LEAD_PICK);
    await run(state, delegateCommand(pickedScout));
    expect(state.ports.routingRequests[0]?.fields).toMatchObject({
      provider: 'codex',
      model: 'gpt-6.1-sol',
      modelReason: 'Codex has the most room left.',
    });
    const [row] = await listAutoDelegations({ db: state.world.db, treeId: WORLD_TREE });
    expect(row?.routing).toEqual({
      provider: 'codex',
      model: 'gpt-6.1-sol',
      effort: 'medium',
      reason: 'Codex has the most room left.',
      proposal: 'kept',
      source: 'lead',
      requested: { provider: 'codex', model: 'gpt-6.1-sol', effort: null },
      modelReason: 'Codex has the most room left.',
      candidates: [
        {
          provider: 'anthropic',
          model: 'sonnet-5.5',
          effort: 'medium',
          order: 1,
          isLighter: false,
          room: { usedPercent: 20, isEstimated: false },
          load: 1,
          cause: null,
        },
        {
          provider: 'codex',
          model: 'gpt-6.1-sol',
          effort: 'medium',
          order: 3,
          isLighter: false,
          room: { usedPercent: 60, isEstimated: true },
          load: 3,
          cause: null,
        },
        {
          provider: 'cursor',
          model: 'auto',
          effort: 'medium',
          order: 2,
          isLighter: false,
          room: { usedPercent: 40, isEstimated: true },
          load: 2,
          cause: 'writer',
        },
      ],
    });
  });

  it("keeps the Lead's words and the cause when a guard changed the pick", async () => {
    const state = await setup();
    const many = Array.from({ length: 20 }, (_, index) =>
      candidateRow({
        provider: 'anthropic',
        model: `sonnet-5.5-${index}`,
        order: 1,
        cause: index < 4 ? 'same-family' : null,
      }),
    );
    state.ports.setRouting({
      ...LEAD_PICK,
      provider: 'anthropic',
      model: 'sonnet-5.5-4',
      reason: 'The Lead asked for Codex GPT-6.1 Sol: out of room until its limit resets.',
      proposal: 'replaced',
      source: 'fallback',
      cause: 'at-limit',
      candidates: many,
    });
    await run(state, delegateCommand(pickedScout));
    const [row] = await listAutoDelegations({ db: state.world.db, treeId: WORLD_TREE });
    expect(row?.routing).toMatchObject({
      provider: 'anthropic',
      source: 'fallback',
      cause: 'at-limit',
      modelReason: 'Codex has the most room left.',
      requested: { provider: 'codex', model: 'gpt-6.1-sol' },
    });
    const stored = row?.routing['candidates'];
    const models = Array.isArray(stored)
      ? stored.map((entry: unknown) => (isRecord(entry) ? entry['model'] : null))
      : [];
    expect(models).toHaveLength(18);
    expect(models[0]).toBe('sonnet-5.5-4');
    expect(models.slice(-2)).toEqual(['sonnet-5.5-0', 'sonnet-5.5-1']);
  });

  it('writes the old shape when the routing weighed nothing, so an older delegation reads the same', async () => {
    const state = await setup();
    await run(state, delegateCommand(scoutAndImplementer));
    const [row] = await listAutoDelegations({ db: state.world.db, treeId: WORLD_TREE });
    expect(Object.keys(row?.routing ?? {}).sort()).toEqual([
      'effort',
      'model',
      'proposal',
      'provider',
      'reason',
      'requested',
    ]);
  });

  it('answers the Lead with the same receipt keys, whatever the routing stores', async () => {
    const state = await setup();
    state.ports.setRouting(LEAD_PICK);
    await run(state, delegateCommand(pickedScout));
    const receipt = await delegationReceipt({
      db: state.world.db,
      treeId: WORLD_TREE,
      requestId: brandId<AutoRequestId>({ value: 'request-1' }),
    });
    expect(Object.keys(receipt?.delegations[0] ?? {}).sort()).toEqual(RECEIPT_KEYS);
    expect(receipt?.delegations[0]).toMatchObject({
      provider: 'codex',
      routingReason: 'Codex has the most room left.',
      proposal: 'kept',
    });
  });
});
