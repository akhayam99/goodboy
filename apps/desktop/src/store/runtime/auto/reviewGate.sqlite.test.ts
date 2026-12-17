import { describe, expect, it } from 'vitest';
import { isRecord } from '@goodboy/types/helpers';
import {
  getAutoArtifact,
  insertAutoOutbox,
  listAutoDelegations,
  registerAutoArtifact,
} from '@goodboy/db';
import {
  AUTO_REFUSAL_TEXT,
  EMPTY_USER_FACTS,
  buildDelegationResult,
  parseChildClosing,
} from '@goodboy/core/auto';
import {
  brandId,
  type AgentId,
  type ArtifactId,
  type AutoDelegationId,
  type AutoOutboxId,
} from '@goodboy/types';
import { runAutoCommand } from './runAutoCommand';
import type { AgentCommand } from './ports';
import { makeAutoWorld, WORLD_NOW, WORLD_TREE } from './testing/autoWorld';
import { LEDGER_MOUNT, makeFakePorts, WORLD_GRANT } from './testing/fakePorts';

const setup = async () => {
  const world = await makeAutoWorld({
    agentIds: ['agent-reviewer'],
    planIds: [{ id: 'report-1', agentId: 'agent-reviewer' }],
  });
  const ports = makeFakePorts();
  return {
    world,
    ports,
    ctx: { db: world.db, scheduler: world.scheduler, ports, now: world.clock.now },
  };
};

type State = Awaited<ReturnType<typeof setup>>;

type CommandParams = {
  readonly spec: unknown;
  readonly requestId: string;
};

const delegateCommand = ({ spec, requestId }: CommandParams): AgentCommand => ({
  verb: 'delegate',
  args: { 'request-id': requestId, spec: JSON.stringify(spec) },
  grant: WORLD_GRANT,
});

type DelegateParams = CommandParams & {
  readonly state: State;
};

const delegate = ({ state, spec, requestId }: DelegateParams) =>
  runAutoCommand({ ctx: state.ctx, command: delegateCommand({ spec, requestId }) });

const IMPLEMENTER = {
  role: 'implementer',
  task: 'raise the retry cap of ledger-core',
  reason: 'a change to the code',
  mount: 'mount-ledger-core',
};

const REVIEWER = {
  role: 'reviewer',
  task: 'review the retry cap change of ledger-core',
  reason: 'judge the change',
  mount: 'mount-ledger-core',
};

const reopenTurn = async ({ state }: { readonly state: State }) => {
  await state.world.db.execute(
    "UPDATE auto_trees SET phase = 'deciding', is_yield_requested = 0, turn_delegate_calls = 0",
    [],
  );
};

type SettleParams = {
  readonly state: State;
  readonly requestId: string;
  readonly result: unknown;
};

const settle = async ({ state, requestId, result }: SettleParams) => {
  await state.world.db.execute(
    "UPDATE auto_delegations SET state = 'settled', outcome = 'completed', settled_at = ?, result_json = ? WHERE request_id = ?",
    [state.world.clock.now(), JSON.stringify(result), requestId],
  );
  state.world.clock.advance({ ms: 1_000 });
  await reopenTurn({ state });
};

type WriterParams = {
  readonly state: State;
  readonly requestId: string;
  readonly lines: number | null;
  readonly paths?: ReadonlyArray<string>;
  readonly isSettled?: boolean;
};

const writerOf = async ({
  state,
  requestId,
  lines,
  paths = ['src/retry/policy.ts'],
  isSettled = true,
}: WriterParams) => {
  const outcome = await delegate({ state, spec: { children: [IMPLEMENTER] }, requestId });
  expect(outcome).toMatchObject({ isOk: true });
  const row = (await listAutoDelegations({ db: state.world.db, treeId: WORLD_TREE })).find(
    (candidate) => candidate.requestId === requestId,
  );
  if (!isSettled) {
    await reopenTurn({ state });
    return;
  }
  const childAgentId = row?.childAgentId ?? '';
  await settle({
    state,
    requestId,
    result: buildDelegationResult({
      delegationId: row?.id ?? '',
      attemptId: row?.firstAttemptId ?? '',
      treeId: WORLD_TREE,
      generation: 1,
      childAgentId,
      role: 'implementer',
      routing: { provider: 'anthropic', model: 'sonnet', effort: 'medium', reason: 'a change' },
      exit: 'ok',
      isTimedOut: false,
      turns: 1,
      durationMs: 1_000,
      closing: parseChildClosing({
        text: `Done.\n<<step-done id="${childAgentId}">>`,
        childAgentId,
      }),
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
    }),
  });
};

const adviceOf = ({ data }: { readonly data?: unknown }): string => {
  const lines = isRecord(data) ? data['changedByTheApp'] : null;
  return Array.isArray(lines) ? lines.join('\n') : '';
};

const rolesOf = async ({ state }: { readonly state: State }) =>
  (await listAutoDelegations({ db: state.world.db, treeId: WORLD_TREE })).map((row) => row.role);

const askReview = ({ state, requestId }: { readonly state: State; readonly requestId: string }) =>
  delegate({ state, spec: { children: [REVIEWER] }, requestId });

const reviewedAfterBigWriter = async ({ state }: { readonly state: State }) => {
  await writerOf({ state, requestId: 'request-big', lines: 250 });
  expect(await askReview({ state, requestId: 'request-review-1' })).toMatchObject({ isOk: true });
  const reviewer = (await listAutoDelegations({ db: state.world.db, treeId: WORLD_TREE })).find(
    (row) => row.role === 'reviewer',
  );
  await settle({ state, requestId: 'request-review-1', result: { schemaVersion: 1 } });
  await writerOf({ state, requestId: 'request-small', lines: 10 });
  return reviewer?.id ?? '';
};

describe('a reviewer the Lead asks for', () => {
  it('is started on a small diff and tells the Lead the floor', async () => {
    const state = await setup();
    await writerOf({ state, requestId: 'request-small', lines: 40 });

    const outcome = await askReview({ state, requestId: 'request-review' });

    expect(outcome).toMatchObject({ isOk: true });
    expect(adviceOf(outcome)).toContain('A review starts past');
    expect(adviceOf(outcome)).toContain('40 changed lines');
    expect(adviceOf(outcome)).toContain('200 changed lines');
    expect(await rolesOf({ state })).toEqual(['implementer', 'reviewer']);
  });

  it('is admitted past 200 changed lines', async () => {
    const state = await setup();
    await writerOf({ state, requestId: 'request-big', lines: 201 });

    expect(await askReview({ state, requestId: 'request-review' })).toMatchObject({ isOk: true });
    expect(await rolesOf({ state })).toEqual(['implementer', 'reviewer']);
  });

  it('is admitted on a protected file even when the diff is small', async () => {
    const state = await setup();
    await writerOf({
      state,
      requestId: 'request-small',
      lines: 6,
      paths: ['src/retry/policy.ts', '.github/workflows/ci.yml'],
    });

    expect(await askReview({ state, requestId: 'request-review' })).toMatchObject({ isOk: true });
  });

  it('is admitted when no line count was read, since the app cannot call the diff small', async () => {
    const state = await setup();
    await writerOf({ state, requestId: 'request-small', lines: null });

    expect(await askReview({ state, requestId: 'request-review' })).toMatchObject({ isOk: true });
  });

  it('is admitted when no writer worked in the conversation', async () => {
    const state = await setup();

    expect(await askReview({ state, requestId: 'request-review' })).toMatchObject({ isOk: true });
    expect(await rolesOf({ state })).toEqual(['reviewer']);
  });

  it('judges only the writers settled after the last review', async () => {
    const state = await setup();
    await reviewedAfterBigWriter({ state });

    const outcome = await askReview({ state, requestId: 'request-review-2' });

    expect(outcome).toMatchObject({ isOk: true });
    expect(adviceOf(outcome)).toContain('A review starts past');
    expect(adviceOf(outcome)).toContain('10 changed lines');
  });

  it('is admitted while another writer still works, never on a partial count', async () => {
    const state = await setup();
    await writerOf({ state, requestId: 'request-small', lines: 40 });
    await writerOf({ state, requestId: 'request-running', lines: null, isSettled: false });

    expect(await askReview({ state, requestId: 'request-review' })).toMatchObject({ isOk: true });
  });

  it('keeps a retried writer in the same block from being refused for its reviewer', async () => {
    const state = await setup();
    await writerOf({ state, requestId: 'request-small', lines: 40 });
    const writer = (await listAutoDelegations({ db: state.world.db, treeId: WORLD_TREE })).find(
      (row) => row.role === 'implementer',
    );

    const outcome = await delegate({
      state,
      spec: {
        children: [
          { retryOf: writer?.id ?? '', reason: 'again', task: 'cap it at five' },
          REVIEWER,
        ],
      },
      requestId: 'request-block',
    });

    expect(outcome).toMatchObject({ isOk: true });
    expect(await rolesOf({ state })).toEqual(['implementer', 'implementer', 'reviewer']);
  });

  it('counts a failed reviewer as no review of the work before it', async () => {
    const state = await setup();
    await writerOf({ state, requestId: 'request-big', lines: 250 });
    expect(await askReview({ state, requestId: 'request-review-1' })).toMatchObject({ isOk: true });
    await state.world.db.execute(
      "UPDATE auto_delegations SET state = 'settled', outcome = 'failed', settled_at = ? WHERE request_id = ?",
      [state.world.clock.now(), 'request-review-1'],
    );
    state.world.clock.advance({ ms: 1_000 });
    await reopenTurn({ state });
    await writerOf({ state, requestId: 'request-small', lines: 10 });

    expect(await askReview({ state, requestId: 'request-review-2' })).toMatchObject({
      isOk: true,
    });
  });

  it('keeps a writer in the same block from being refused for its reviewer', async () => {
    const state = await setup();
    await writerOf({ state, requestId: 'request-small', lines: 40 });

    const outcome = await delegate({
      state,
      spec: { children: [IMPLEMENTER, REVIEWER] },
      requestId: 'request-block',
    });

    expect(outcome).toMatchObject({ isOk: true });
    expect(await rolesOf({ state })).toEqual(['implementer', 'implementer', 'reviewer']);
  });
});

describe('a reviewer the Lead already started', () => {
  it('is retried without the check', async () => {
    const state = await setup();
    const reviewerId = await reviewedAfterBigWriter({ state });

    const retried = await delegate({
      state,
      spec: { children: [{ retryOf: reviewerId, reason: 'the report was cut' }] },
      requestId: 'request-retry',
    });

    expect(retried).toMatchObject({ isOk: true });
    expect(adviceOf(retried)).toBe('');
  });

  it('starts a fresh one on a small change with the advice', async () => {
    const state = await setup();
    await reviewedAfterBigWriter({ state });

    const fresh = await askReview({ state, requestId: 'request-fresh' });

    expect(fresh).toMatchObject({ isOk: true });
    expect(adviceOf(fresh)).toContain('A review starts past');
  });

  it('is continued with new words without the check', async () => {
    const state = await setup();
    const reviewerId = await reviewedAfterBigWriter({ state });

    const continued = await delegate({
      state,
      spec: {
        children: [
          {
            retryOf: reviewerId,
            reason: 'one more question',
            task: 'check the retry cap again for the zero case',
          },
        ],
      },
      requestId: 'request-continue',
    });

    expect(continued).toMatchObject({ isOk: true });
  });

  it('is revised without the check', async () => {
    const state = await setup();
    await writerOf({ state, requestId: 'request-small', lines: 10 });
    await registerAutoArtifact({
      db: state.world.db,
      artifact: {
        artifactId: brandId<ArtifactId>({ value: 'report-1' }),
        treeId: WORLD_TREE,
        kind: 'plan',
        ownerAgentId: brandId<AgentId>({ value: 'agent-reviewer' }),
        ownerDelegationId: brandId<AutoDelegationId>({ value: 'delegation-reviewer' }),
        ownerRole: 'reviewer',
        nowMs: WORLD_NOW,
      },
    });
    expect(
      await getAutoArtifact({
        db: state.world.db,
        artifactId: brandId<ArtifactId>({ value: 'report-1' }),
      }),
    ).not.toBeNull();

    const revised = await delegate({
      state,
      spec: {
        children: [
          {
            revises: { artifactId: 'report-1', expectedRevision: 1 },
            reason: 'the report missed the zero case',
            task: 'add the zero case',
          },
        ],
      },
      requestId: 'request-revise',
    });

    expect(revised).toMatchObject({ isOk: true });
  });
});

type SayParams = {
  readonly state: State;
  readonly id: string;
  readonly text: string;
};

const userSays = ({ state, id, text }: SayParams) =>
  insertAutoOutbox({
    db: state.world.db,
    outbox: {
      id: brandId<AutoOutboxId>({ value: id }),
      treeId: WORLD_TREE,
      generation: 1,
      kind: 'user',
      joinKey: `user:${id}`,
      payload: { kind: 'user', text, facts: EMPTY_USER_FACTS },
      nowMs: WORLD_NOW,
    },
  });

type PatchParams = {
  readonly lines: number;
};

const patchOf = ({ lines }: PatchParams): string =>
  [
    'diff --git a/src/retry/policy.ts b/src/retry/policy.ts',
    '--- a/src/retry/policy.ts',
    '+++ b/src/retry/policy.ts',
    `@@ -0,0 +1,${lines} @@`,
    ...Array.from({ length: lines }, (_, index) => `+const step${index} = ${index};`),
  ].join('\n');

const smallWriter = ({ state }: { readonly state: State }) =>
  writerOf({ state, requestId: 'request-small', lines: 40 });

const LEDGER_PATH = LEDGER_MOUNT.worktreePath ?? '';

const askedReview = { ...REVIEWER, userAsked: true };

describe('a reviewer the user asked for', () => {
  it('passes a small diff when the latest message asks for a review', async () => {
    const state = await setup();
    await smallWriter({ state });
    await userSays({ state, id: 'user-1', text: 'please review the retry cap change' });

    const outcome = await delegate({
      state,
      spec: { children: [askedReview] },
      requestId: 'request-review',
    });

    expect(outcome).toMatchObject({ isOk: true });
    expect(await rolesOf({ state })).toEqual(['implementer', 'reviewer']);
  });

  it('keeps the floor when the flag has no ask behind it in the latest message', async () => {
    const state = await setup();
    await smallWriter({ state });
    await userSays({ state, id: 'user-1', text: 'raise the retry cap to five' });

    const outcome = await delegate({
      state,
      spec: { children: [askedReview] },
      requestId: 'request-review',
    });

    expect(outcome).toMatchObject({ isOk: true });
    expect(adviceOf(outcome)).toContain('A review starts past');
  });

  it('keeps the floor when the user asked but the Lead did not say so', async () => {
    const state = await setup();
    await smallWriter({ state });
    await userSays({ state, id: 'user-1', text: 'please review the retry cap change' });

    const outcome = await askReview({ state, requestId: 'request-review' });

    expect(outcome).toMatchObject({ isOk: true });
    expect(adviceOf(outcome)).toContain('A review starts past');
  });

  it('passes a small diff when the user named the model, and asks for exactly that model', async () => {
    const state = await setup();
    await smallWriter({ state });
    await userSays({
      state,
      id: 'user-1',
      text: 'check the retry cap change with a Fable 5.2 agent',
    });

    const outcome = await delegate({
      state,
      spec: { children: [{ ...REVIEWER, model: 'Fable 5.2' }] },
      requestId: 'request-review',
    });

    expect(outcome).toMatchObject({ isOk: true });
    const asked = state.ports.routingRequests.at(-1);
    expect(asked).toMatchObject({ role: 'reviewer', isModelNamed: true });
    expect(asked?.fields.model).toBe('Fable 5.2');
  });

  it('never lets a model the user did not name lift the floor', async () => {
    const state = await setup();
    await smallWriter({ state });
    await userSays({ state, id: 'user-1', text: 'raise the retry cap to five' });

    const outcome = await delegate({
      state,
      spec: { children: [{ ...REVIEWER, model: 'Fable 5.2' }] },
      requestId: 'request-review',
    });

    expect(outcome).toMatchObject({ isOk: true });
    expect(adviceOf(outcome)).toContain('A review starts past');
  });
});

describe('a reviewer whose brief names a pull request or a branch', () => {
  const NAMED = { ...REVIEWER, task: 'review pull request #321 of ledger-core' };

  it('measures the named pull request, not the recent writers', async () => {
    const state = await setup();
    await smallWriter({ state });
    state.ports.setReviewPatch(LEDGER_PATH, patchOf({ lines: 400 }));

    const outcome = await delegate({
      state,
      spec: { children: [NAMED] },
      requestId: 'request-review',
    });

    expect(outcome).toMatchObject({ isOk: true });
  });

  it('refuses a small named pull request and says it measured that one', async () => {
    const state = await setup();
    await writerOf({ state, requestId: 'request-big', lines: 400 });
    state.ports.setReviewPatch(LEDGER_PATH, patchOf({ lines: 30 }));

    const outcome = await delegate({
      state,
      spec: { children: [NAMED] },
      requestId: 'request-review',
    });

    expect(outcome).toMatchObject({ isOk: true });
    expect(adviceOf(outcome)).toContain('A review starts past');
    expect(adviceOf(outcome)).toContain('pull request or branch you named is 30 changed lines');
  });

  it('measures the branch the brief names', async () => {
    const state = await setup();
    await smallWriter({ state });
    state.ports.setReviewPatch(LEDGER_PATH, patchOf({ lines: 250 }));

    const outcome = await delegate({
      state,
      spec: { children: [{ ...REVIEWER, task: `review the work on ${LEDGER_MOUNT.branch}` }] },
      requestId: 'request-review',
    });

    expect(outcome).toMatchObject({ isOk: true });
  });

  it('is admitted when the diff of the named pull request cannot be read', async () => {
    const state = await setup();
    await smallWriter({ state });

    const outcome = await delegate({
      state,
      spec: { children: [NAMED] },
      requestId: 'request-review',
    });

    expect(outcome).toMatchObject({ isOk: true });
  });
});

describe('the refusal of a small review', () => {
  const SELF_SERVICE =
    /\b(?:do|finish|review|read)\b[^.]*\b(?:it|one|the review)\b[^.]*\byourself\b/i;

  it('points the Lead to the flag, the user or a scout and never to doing the review itself', async () => {
    const state = await setup();
    await smallWriter({ state });

    const outcome = await askReview({ state, requestId: 'request-review' });

    expect(adviceOf(outcome)).toContain('"userAsked":true');
    expect(adviceOf(outcome)).toContain('was started anyway');
    expect(adviceOf(outcome)).toContain('a scout reads and reports');
    expect(adviceOf(outcome)).not.toContain('Finish without one');
    expect(adviceOf(outcome)).not.toMatch(SELF_SERVICE);
  });

  it('keeps the generic refusal text clear of do-it-yourself advice', () => {
    expect(AUTO_REFUSAL_TEXT.review_small).toContain('"userAsked":true');
    expect(AUTO_REFUSAL_TEXT.review_small).not.toContain('Finish without one');
    expect(AUTO_REFUSAL_TEXT.review_small).not.toMatch(SELF_SERVICE);
  });
});

describe('a reviewer on a model the user named', () => {
  it('keeps the named model through a retry of that reviewer', async () => {
    const state = await setup();
    await userSays({ state, id: 'user-1', text: 'check the retry cap with a Fable 5.2 agent' });
    await delegate({
      state,
      spec: { children: [{ ...REVIEWER, model: 'Fable 5.2' }] },
      requestId: 'request-review',
    });
    const reviewer = (await listAutoDelegations({ db: state.world.db, treeId: WORLD_TREE })).find(
      (row) => row.role === 'reviewer',
    );
    await settle({ state, requestId: 'request-review', result: { schemaVersion: 1 } });

    const retried = await delegate({
      state,
      spec: { children: [{ retryOf: reviewer?.id ?? '', reason: 'the report was cut' }] },
      requestId: 'request-retry',
    });

    expect(retried).toMatchObject({ isOk: true });
    const asked = state.ports.routingRequests.at(-1);
    expect(asked).toMatchObject({ isModelNamed: true });
    expect(asked?.fields.model).toBe('Fable 5.2');
  });
});

describe('the floor on a named pull request while work is still going', () => {
  const NAMED = { ...REVIEWER, task: 'review pull request #321 of ledger-core' };

  it('waits for the diff while a writer is unsettled', async () => {
    const state = await setup();
    await writerOf({ state, requestId: 'request-running', lines: null, isSettled: false });
    state.ports.setReviewPatch(LEDGER_PATH, patchOf({ lines: 10 }));

    const outcome = await delegate({ state, spec: { children: [NAMED] }, requestId: 'request-r' });

    expect(outcome).toMatchObject({ isOk: true });
  });

  it('is admitted beside a writer in the same block', async () => {
    const state = await setup();
    state.ports.setReviewPatch(LEDGER_PATH, patchOf({ lines: 10 }));

    const outcome = await delegate({
      state,
      spec: { children: [IMPLEMENTER, NAMED] },
      requestId: 'request-block',
    });

    expect(outcome).toMatchObject({ isOk: true });
  });

  it('takes an explicit mount by name and never measures another checkout', async () => {
    const state = await setup();
    await writerOf({ state, requestId: 'request-big', lines: 400 });
    state.ports.setReviewPatch(LEDGER_PATH, patchOf({ lines: 10 }));

    const outcome = await delegate({
      state,
      spec: { children: [{ ...NAMED, mount: 'ledger-core' }] },
      requestId: 'request-r',
    });

    expect(outcome).toMatchObject({ isOk: true });
    expect(adviceOf(outcome)).toContain('A review starts past');
  });
});
