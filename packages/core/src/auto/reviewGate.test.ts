import { describe, expect, it } from 'vitest';
import { parseChildClosing } from './closing';
import { buildDelegationResult } from './result';
import {
  isReviewWarranted,
  reviewRefusalOf,
  reviewWorkOf,
  type ReviewDelegation,
  type ReviewWork,
} from './reviewGate';
import { AUTO_REVIEW_FLOOR_LINES } from './roles';

const ID = 'agent-implementer-1';

type WriterParams = {
  readonly lines: number | string | null;
  readonly settledAt?: number | null;
  readonly createdAt?: number;
  readonly paths?: ReadonlyArray<string>;
  readonly outcome?: string | null;
  readonly request?: Readonly<Record<string, unknown>>;
};

const writerOf = ({
  lines,
  paths = ['src/retry/policy.ts'],
  outcome = 'completed',
  request = {},
  settledAt = 10,
  createdAt = 1,
}: WriterParams): ReviewDelegation => {
  const built = buildDelegationResult({
    delegationId: 'delegation-1',
    attemptId: 'attempt-1',
    treeId: 'tree-1',
    generation: 1,
    childAgentId: ID,
    role: 'implementer',
    routing: { provider: 'anthropic', model: 'sonnet', effort: 'medium', reason: 'a change' },
    exit: 'ok',
    isTimedOut: false,
    turns: 1,
    durationMs: 1_000,
    closing: parseChildClosing({ text: `Done.\n<<step-done id="${ID}">>`, childAgentId: ID }),
    summary: null,
    summarySource: 'child',
    changedFiles: paths.map((path) => ({ path, ownership: 'attempt' as const })),
    changedLines: typeof lines === 'number' ? lines : null,
    checks: [],
    artifacts: [],
    artifactPersistence: 'not_applicable',
    isArtifactExpected: false,
    openQuestions: [],
    costUsd: 0.1,
  });
  return {
    role: 'implementer',
    outcome,
    request,
    createdAt,
    settledAt,
    result:
      typeof lines === 'string'
        ? { ...built, verified: { ...built.verified, changedLines: lines } }
        : built,
  };
};

const scout: ReviewDelegation = {
  role: 'scout',
  outcome: 'completed',
  request: {},
  result: null,
  createdAt: 1,
  settledAt: 2,
};

type ReviewerParams = {
  readonly createdAt: number;
};

const reviewerOf = ({ createdAt }: ReviewerParams): ReviewDelegation => ({
  ...scout,
  role: 'reviewer',
  createdAt,
});

type WorkParams = {
  readonly lines: number;
  readonly paths?: ReadonlyArray<string>;
};

const workOf = ({ lines, paths = ['src/retry/policy.ts'] }: WorkParams): ReviewWork => ({
  lines,
  paths,
  isForcePush: false,
});

const work = (delegations: ReadonlyArray<ReviewDelegation>) =>
  reviewWorkOf({ delegations, isBatchWithWriter: false });

describe('the work a review would judge', () => {
  it('is unknown when no writer finished, so the app cannot call it small', () => {
    expect(work([])).toBeNull();
    expect(work([scout])).toBeNull();
  });

  it('adds the lines and the attempt files of every finished writer', () => {
    expect(
      work([
        scout,
        writerOf({ lines: 40, paths: ['src/retry/policy.ts'] }),
        writerOf({ lines: 25, paths: ['src/retry/policy.test.ts', 'src/retry/policy.ts'] }),
      ]),
    ).toEqual({
      lines: 65,
      paths: ['src/retry/policy.test.ts', 'src/retry/policy.ts'],
      isForcePush: false,
    });
  });

  it('is unknown when one writer has no line count or a stored count that is not a number', () => {
    expect(work([writerOf({ lines: 40 }), writerOf({ lines: null })])).toBeNull();
    expect(work([writerOf({ lines: 'many' })])).toBeNull();
  });

  it('is unknown while any writer has not settled, never a partial count', () => {
    expect(
      work([writerOf({ lines: 40 }), writerOf({ lines: null, outcome: null, settledAt: null })]),
    ).toBeNull();
  });

  it('is unknown for a block that carries its own writer', () => {
    expect(
      reviewWorkOf({ delegations: [writerOf({ lines: 40 })], isBatchWithWriter: true }),
    ).toBeNull();
  });

  it('counts only the writers settled after the last reviewer', () => {
    expect(
      work([
        writerOf({ lines: 250, settledAt: 10 }),
        reviewerOf({ createdAt: 20 }),
        writerOf({ lines: 10, settledAt: 30 }),
      ])?.lines,
    ).toBe(10);
    expect(
      work([writerOf({ lines: 250, settledAt: 10 }), reviewerOf({ createdAt: 20 })]),
    ).toBeNull();
  });

  it('ignores a reviewer that failed, since it judged nothing', () => {
    expect(
      work([
        writerOf({ lines: 250, settledAt: 10 }),
        { ...reviewerOf({ createdAt: 20 }), outcome: 'failed' },
        writerOf({ lines: 10, settledAt: 30 }),
      ])?.lines,
    ).toBe(260);
  });

  it('reads a force push on a writer it counts', () => {
    expect(
      work([writerOf({ lines: 3, request: { publish: { mode: 'force' } } })])?.isForcePush,
    ).toBe(true);
    expect(
      work([writerOf({ lines: 3, request: { publish: { mode: 'push' } } })])?.isForcePush,
    ).toBe(false);
  });
});

describe('a review of a small change', () => {
  it('is refused up to the floor and admitted past it', () => {
    expect(reviewRefusalOf({ work: workOf({ lines: AUTO_REVIEW_FLOOR_LINES }) })).toContain(
      `${AUTO_REVIEW_FLOOR_LINES} changed lines`,
    );
    expect(reviewRefusalOf({ work: workOf({ lines: AUTO_REVIEW_FLOOR_LINES + 1 }) })).toBeNull();
  });

  it('is admitted on a protected file whatever the size', () => {
    expect(
      isReviewWarranted({
        work: workOf({ lines: 4, paths: ['src/retry/policy.ts', '.github/workflows/ci.yml'] }),
      }),
    ).toBe(true);
    expect(isReviewWarranted({ work: workOf({ lines: 4, paths: ['CODEOWNERS'] }) })).toBe(true);
    expect(isReviewWarranted({ work: workOf({ lines: 4, paths: ['docs/retry.md'] }) })).toBe(false);
  });

  it('is admitted on a force push and when the size is unknown', () => {
    expect(isReviewWarranted({ work: { ...workOf({ lines: 4 }), isForcePush: true } })).toBe(true);
    expect(reviewRefusalOf({ work: null })).toBeNull();
  });

  it('names the size in the words the Lead reads', () => {
    expect(reviewRefusalOf({ work: workOf({ lines: 1 }) })).toContain('1 changed line and');
    expect(reviewRefusalOf({ work: workOf({ lines: 40 }) })).toContain('40 changed lines');
  });
});
