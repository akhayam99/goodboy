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
  readonly lines: number | null;
  readonly paths?: ReadonlyArray<string>;
  readonly outcome?: string | null;
  readonly request?: Readonly<Record<string, unknown>>;
};

const writerOf = ({
  lines,
  paths = ['src/retry/policy.ts'],
  outcome = 'completed',
  request = {},
}: WriterParams): ReviewDelegation => ({
  role: 'implementer',
  outcome,
  request,
  result: buildDelegationResult({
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
    changedLines: lines,
    checks: [],
    artifacts: [],
    artifactPersistence: 'not_applicable',
    isArtifactExpected: false,
    openQuestions: [],
    costUsd: 0.1,
  }),
});

const scout: ReviewDelegation = { role: 'scout', outcome: 'completed', request: {}, result: null };

const workOf = (
  lines: number,
  paths: ReadonlyArray<string> = ['src/retry/policy.ts'],
): ReviewWork => ({
  lines,
  paths,
  isForcePush: false,
});

describe('the work a review would judge', () => {
  it('is unknown when no writer finished, so the app cannot call it small', () => {
    expect(reviewWorkOf({ delegations: [] })).toBeNull();
    expect(reviewWorkOf({ delegations: [scout] })).toBeNull();
    expect(reviewWorkOf({ delegations: [writerOf({ lines: 40, outcome: null })] })).toBeNull();
  });

  it('adds the lines and the attempt files of every finished writer', () => {
    const work = reviewWorkOf({
      delegations: [
        scout,
        writerOf({ lines: 40, paths: ['src/retry/policy.ts'] }),
        writerOf({ lines: 25, paths: ['src/retry/policy.test.ts', 'src/retry/policy.ts'] }),
      ],
    });
    expect(work).toEqual({
      lines: 65,
      paths: ['src/retry/policy.test.ts', 'src/retry/policy.ts'],
      isForcePush: false,
    });
  });

  it('is unknown when one writer has no line count', () => {
    expect(
      reviewWorkOf({ delegations: [writerOf({ lines: 40 }), writerOf({ lines: null })] }),
    ).toBeNull();
  });

  it('reads a force push on any writer', () => {
    const work = reviewWorkOf({
      delegations: [writerOf({ lines: 3, request: { publish: { mode: 'force' } } })],
    });
    expect(work?.isForcePush).toBe(true);
  });
});

describe('a review of a small change', () => {
  it('is refused up to the floor and admitted past it', () => {
    expect(reviewRefusalOf({ work: workOf(AUTO_REVIEW_FLOOR_LINES) })).toContain(
      `${AUTO_REVIEW_FLOOR_LINES} changed lines`,
    );
    expect(reviewRefusalOf({ work: workOf(AUTO_REVIEW_FLOOR_LINES + 1) })).toBeNull();
  });

  it('is admitted on a protected file whatever the size', () => {
    expect(
      isReviewWarranted({ work: workOf(4, ['src/retry/policy.ts', '.github/workflows/ci.yml']) }),
    ).toBe(true);
    expect(isReviewWarranted({ work: workOf(4, ['CODEOWNERS']) })).toBe(true);
    expect(isReviewWarranted({ work: workOf(4, ['docs/retry.md']) })).toBe(false);
  });

  it('is admitted on a force push and when the size is unknown', () => {
    expect(isReviewWarranted({ work: { ...workOf(4), isForcePush: true } })).toBe(true);
    expect(reviewRefusalOf({ work: null })).toBeNull();
  });

  it('names the size in the words the Lead reads', () => {
    expect(reviewRefusalOf({ work: workOf(1) })).toContain('1 changed line and');
    expect(reviewRefusalOf({ work: workOf(40) })).toContain('40 changed lines');
  });
});
