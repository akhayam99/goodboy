import { PROTECTED_FILE_PATTERNS, isPathInPattern } from './launchGuard';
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

type RefusalParams = {
  readonly work: ReviewWork | null;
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

export const reviewRefusalOf = ({ work }: RefusalParams): string | null => {
  if (work === null || isReviewWarranted({ work })) {
    return null;
  }
  const noun = work.lines === 1 ? 'line' : 'lines';
  return `The work so far is ${work.lines} changed ${noun} and no protected file. A review starts past ${AUTO_REVIEW_FLOOR_LINES} changed lines, on a protected file or on a force push. Finish without one and say in your reply what you checked. Nothing was started`;
};
