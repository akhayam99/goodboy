import { isRecord } from '@goodboy/types/helpers';
import { PROTECTED_FILE_PATTERNS, isPathInPattern } from './launchGuard';
import { storedResultOf } from './result';
import { AUTO_REVIEW_FLOOR_LINES, isAutoWriterRole, parseAutoDelegationRole } from './roles';

export type ReviewDelegation = Readonly<{
  role: string;
  outcome: string | null;
  request: Readonly<Record<string, unknown>>;
  result: unknown;
}>;

export type ReviewWork = Readonly<{
  lines: number;
  paths: ReadonlyArray<string>;
  isForcePush: boolean;
}>;

type WorkParams = {
  readonly delegations: ReadonlyArray<ReviewDelegation>;
};

type WriterParams = {
  readonly delegation: ReviewDelegation;
};

const isWriterDelegation = ({ delegation }: WriterParams): boolean => {
  const role = parseAutoDelegationRole({ role: delegation.role });
  return role !== null && isAutoWriterRole({ role });
};

const isForcePushOf = ({ delegation }: WriterParams): boolean => {
  const publish = delegation.request['publish'];
  return isRecord(publish) && publish['mode'] === 'force';
};

export const reviewWorkOf = ({ delegations }: WorkParams): ReviewWork | null => {
  const writers = delegations.filter((delegation) => isWriterDelegation({ delegation }));
  const isForcePush = writers.some((delegation) => isForcePushOf({ delegation }));
  const done = writers.filter((delegation) => delegation.outcome === 'completed');
  if (done.length === 0) {
    return isForcePush ? { lines: 0, paths: [], isForcePush } : null;
  }
  let lines = 0;
  const paths = new Set<string>();
  for (const delegation of done) {
    const result = storedResultOf({ value: delegation.result });
    const changed = result?.verified.changedLines;
    if (result === null || changed === undefined) {
      return isForcePush ? { lines: 0, paths: [], isForcePush } : null;
    }
    lines += changed;
    for (const file of result.verified.changedFiles) {
      if (file.ownership === 'attempt') {
        paths.add(file.path);
      }
    }
  }
  return { lines, paths: [...paths].sort(), isForcePush };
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
