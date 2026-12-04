import { describe, expect, it } from 'vitest';
import { getAutoTree, listAutoDelegations } from '@goodboy/db';
import { buildDelegationResult, parseChildClosing } from '@goodboy/core/auto';
import { runAutoCommand } from './runAutoCommand';
import type { AgentCommand } from './ports';
import { makeAutoWorld, startNewTurn, WORLD_TREE } from './testing/autoWorld';
import { makeFakePorts, WORLD_GRANT } from './testing/fakePorts';

const setup = async () => {
  const world = await makeAutoWorld();
  const ports = makeFakePorts();
  return { world, ctx: { db: world.db, scheduler: world.scheduler, ports, now: world.clock.now } };
};

type State = Awaited<ReturnType<typeof setup>>;

const delegateCommand = (spec: unknown, requestId: string): AgentCommand => ({
  verb: 'delegate',
  args: { 'request-id': requestId, spec: JSON.stringify(spec) },
  grant: WORLD_GRANT,
});

const implementer = {
  children: [
    {
      role: 'implementer',
      task: 'raise the retry cap of ledger-core',
      reason: 'a change to the code',
      mount: 'mount-ledger-core',
    },
  ],
};

const reviewer = {
  children: [
    {
      role: 'reviewer',
      task: 'review the retry cap change of ledger-core',
      reason: 'judge the change',
      mount: 'mount-ledger-core',
    },
  ],
};

type FinishedParams = {
  readonly state: State;
  readonly lines: number | null;
  readonly paths: ReadonlyArray<string>;
};

const finishedWriterOf = async ({ state, lines, paths }: FinishedParams) => {
  await runAutoCommand({
    ctx: state.ctx,
    command: delegateCommand(implementer, 'request-writer'),
  });
  const [row] = await listAutoDelegations({ db: state.world.db, treeId: WORLD_TREE });
  const closing = parseChildClosing({
    text: `Done.\n<<step-done id="${row?.childAgentId}">>`,
    childAgentId: row?.childAgentId ?? '',
  });
  const result = buildDelegationResult({
    delegationId: row?.id ?? '',
    attemptId: row?.firstAttemptId ?? '',
    treeId: WORLD_TREE,
    generation: 1,
    childAgentId: row?.childAgentId ?? '',
    role: 'implementer',
    routing: { provider: 'anthropic', model: 'sonnet', effort: 'medium', reason: 'a change' },
    exit: 'ok',
    isTimedOut: false,
    turns: 1,
    durationMs: 1_000,
    closing,
    summary: null,
    summarySource: 'child',
    changedFiles: paths.map((path) => ({ path, ownership: 'attempt' as const })),
    changedLines: lines,
    checks: [],
    artifacts: [],
    artifactPersistence: 'not_applicable',
    isArtifactExpected: false,
    openQuestions: [],
    costUsd: 0.1,
  });
  await state.world.db.execute(
    "UPDATE auto_delegations SET state = 'settled', outcome = 'completed', settled_at = ?, result_json = ?",
    [state.world.clock.now(), JSON.stringify(result)],
  );
  const tree = await getAutoTree({ db: state.world.db, treeId: WORLD_TREE });
  await startNewTurn({
    world: state.world,
    expectedPhaseRev: tree?.phaseRev ?? 0,
    from: ['delegating'],
  });
};

const rolesOf = async ({ state }: { readonly state: State }) =>
  (await listAutoDelegations({ db: state.world.db, treeId: WORLD_TREE })).map((row) => row.role);

describe('a reviewer the Lead asks for', () => {
  it('is refused on a small diff, tells the Lead the floor and starts nothing', async () => {
    const state = await setup();
    await finishedWriterOf({ state, lines: 40, paths: ['src/retry/policy.ts'] });

    const outcome = await runAutoCommand({
      ctx: state.ctx,
      command: delegateCommand(reviewer, 'request-review'),
    });

    expect(outcome).toMatchObject({ isOk: false, code: 'review_small' });
    expect(outcome.error).toContain('40 changed lines');
    expect(outcome.error).toContain('200 changed lines');
    expect(await rolesOf({ state })).toEqual(['implementer']);
  });

  it('is admitted past 200 changed lines', async () => {
    const state = await setup();
    await finishedWriterOf({ state, lines: 201, paths: ['src/retry/policy.ts'] });

    const outcome = await runAutoCommand({
      ctx: state.ctx,
      command: delegateCommand(reviewer, 'request-review'),
    });

    expect(outcome).toMatchObject({ isOk: true });
    expect(await rolesOf({ state })).toEqual(['implementer', 'reviewer']);
  });

  it('is admitted on a protected file even when the diff is small', async () => {
    const state = await setup();
    await finishedWriterOf({
      state,
      lines: 6,
      paths: ['src/retry/policy.ts', '.github/workflows/ci.yml'],
    });

    const outcome = await runAutoCommand({
      ctx: state.ctx,
      command: delegateCommand(reviewer, 'request-review'),
    });

    expect(outcome).toMatchObject({ isOk: true });
  });

  it('is admitted when no line count was read, since the app cannot call the diff small', async () => {
    const state = await setup();
    await finishedWriterOf({ state, lines: null, paths: ['src/retry/policy.ts'] });

    const outcome = await runAutoCommand({
      ctx: state.ctx,
      command: delegateCommand(reviewer, 'request-review'),
    });

    expect(outcome).toMatchObject({ isOk: true });
  });

  it('is admitted when no writer worked in the conversation', async () => {
    const state = await setup();

    const outcome = await runAutoCommand({
      ctx: state.ctx,
      command: delegateCommand(reviewer, 'request-review'),
    });

    expect(outcome).toMatchObject({ isOk: true });
    expect(await rolesOf({ state })).toEqual(['reviewer']);
  });
});
