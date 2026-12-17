import { PROTECTED_FILE_PATTERNS, isPathInPattern } from './launchGuard';
import { changedLinesOfPatch } from './patchLineCount';
import { pathsOfPatch } from './patchPaths';
import { publishOfRequest } from './publish';
import { storedResultOf } from './result';
import { AUTO_REVIEW_FLOOR_LINES, isAutoWriterRole, parseAutoDelegationRole } from './roles';

export type ReviewDelegation = Readonly<{
  role: string;
  outcome: string | null;
  request: Readonly<Record<string, unknown>>;
  result: unknown;
  createdAt: number;
  settledAt: number | null;
}>;

export type ReviewWork = Readonly<{
  lines: number;
  paths: ReadonlyArray<string>;
  isForcePush: boolean;
}>;

type WorkParams = {
  readonly delegations: ReadonlyArray<ReviewDelegation>;
  readonly isBatchWithWriter: boolean;
};

type WriterParams = {
  readonly delegation: ReviewDelegation;
};

const isWriterDelegation = ({ delegation }: WriterParams): boolean => {
  const role = parseAutoDelegationRole({ role: delegation.role });
  return role !== null && isAutoWriterRole({ role });
};

const isForcePushOf = ({ delegation }: WriterParams): boolean =>
  publishOfRequest({ request: delegation.request })?.mode === 'force';

export const reviewWorkOf = ({ delegations, isBatchWithWriter }: WorkParams): ReviewWork | null => {
  if (isBatchWithWriter) {
    return null;
  }
  const writers = delegations.filter((delegation) => isWriterDelegation({ delegation }));
  if (writers.some((delegation) => delegation.outcome === null)) {
    return null;
  }
  const lastReview = Math.max(
    0,
    ...delegations
      .filter(
        (delegation) =>
          delegation.role === 'reviewer' &&
          (delegation.outcome === null || delegation.outcome === 'completed'),
      )
      .map((delegation) => delegation.createdAt),
  );
  const fresh = writers.filter(
    (delegation) => delegation.outcome === 'completed' && (delegation.settledAt ?? 0) > lastReview,
  );
  if (fresh.length === 0) {
    return null;
  }
  let lines = 0;
  const paths = new Set<string>();
  for (const delegation of fresh) {
    const result = storedResultOf({ value: delegation.result });
    const changed = result?.verified.changedLines;
    if (result === null || typeof changed !== 'number') {
      return null;
    }
    lines += changed;
    for (const file of result.verified.changedFiles) {
      if (file.ownership === 'attempt') {
        paths.add(file.path);
      }
    }
  }
  return {
    lines,
    paths: [...paths].sort(),
    isForcePush: fresh.some((delegation) => isForcePushOf({ delegation })),
  };
};

type PatchWorkParams = {
  readonly patch: string;
  readonly isForcePush: boolean;
};

export const reviewWorkOfPatch = ({ patch, isForcePush }: PatchWorkParams): ReviewWork => ({
  lines: changedLinesOfPatch({ patch }),
  paths: [...pathsOfPatch({ patch })].sort(),
  isForcePush,
});

export const isReviewDeferred = ({ delegations, isBatchWithWriter }: WorkParams): boolean =>
  isBatchWithWriter ||
  delegations.some(
    (delegation) => isWriterDelegation({ delegation }) && delegation.outcome === null,
  );

export type ReviewScope = 'recent' | 'named';

type RefusalParams = {
  readonly work: ReviewWork | null;
};

type TextRefusalParams = RefusalParams & {
  readonly scope?: ReviewScope;
};

type PathParams = {
  readonly path: string;
};

const isProtectedPath = ({ path }: PathParams): boolean =>
  PROTECTED_FILE_PATTERNS.some((pattern) => isPathInPattern({ pattern, path }));

export const isReviewWarranted = ({ work }: RefusalParams): boolean =>
  work === null ||
  work.isForcePush ||
  work.lines > AUTO_REVIEW_FLOOR_LINES ||
  work.paths.some((path) => isProtectedPath({ path }));

export const REVIEW_SMALL_WAY_FORWARD =
  'If the user asked for this review in their last message, send the same child again with "userAsked":true. If not, tell them no review started and why. Never read the diff yourself: a scout reads and reports.';

const REVIEW_SMALL_ADVICE =
  'The reviewer was started anyway. Next time send "userAsked":true when the user asked for the review in their last message; a review of a change this small is optional otherwise. Never read the diff yourself: a scout reads and reports.';

export const reviewRefusalOf = ({ work, scope = 'recent' }: TextRefusalParams): string | null => {
  if (work === null || isReviewWarranted({ work })) {
    return null;
  }
  const noun = work.lines === 1 ? 'line' : 'lines';
  const subject =
    scope === 'named'
      ? `The pull request or branch you named is ${work.lines} changed ${noun} and no protected file.`
      : `The work so far is ${work.lines} changed ${noun} and no protected file.`;
  return `${subject} A review starts past ${AUTO_REVIEW_FLOOR_LINES} changed lines, on a protected file, on a force push, or when the user asked for it. ${REVIEW_SMALL_ADVICE}`;
};
