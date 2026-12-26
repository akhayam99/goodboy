import { readMockMountDiffStat } from '../../../../shared/lib/mockFixtures';
import { worktreeChangedFiles } from '../../../../features/worktree/worktree';

export type MountDiff = Readonly<{
  additions: number;
  deletions: number;
}>;

type Params = {
  readonly worktreePath: string;
  readonly baseBranch: string | null;
  readonly revision: string;
};

type Cached = {
  readonly revision: string;
  readonly readAt: number;
  readonly request: Promise<MountDiff | null>;
};

const MAX_AT_ONCE = 3;
const FRESH_MS = 60_000;

const cachedByTarget = new Map<string, Cached>();
const waiting: Array<() => void> = [];
let running = 0;

const startNext = (): void => {
  if (running >= MAX_AT_ONCE) {
    return;
  }
  const next = waiting.shift();
  if (next === undefined) {
    return;
  }
  running += 1;
  next();
};

const finishOne = (): void => {
  running -= 1;
  startNext();
};

type ReadParams = Pick<Params, 'worktreePath' | 'baseBranch'>;

const readMountDiff = async ({
  worktreePath,
  baseBranch,
}: ReadParams): Promise<MountDiff | null> => {
  const mocked = readMockMountDiffStat({ worktreePath });
  if (mocked !== null) {
    return mocked;
  }
  const summary = await worktreeChangedFiles({ worktreePath, baseBranch });
  return summary == null ? null : { additions: summary.additions, deletions: summary.deletions };
};

export const queueMountDiff = ({
  worktreePath,
  baseBranch,
  revision,
}: Params): Promise<MountDiff | null> => {
  const key = `${worktreePath}@${baseBranch ?? ''}`;
  const cached = cachedByTarget.get(key);
  if (
    cached !== undefined &&
    cached.revision === revision &&
    Date.now() - cached.readAt < FRESH_MS
  ) {
    return cached.request;
  }
  const request = new Promise<MountDiff | null>((resolve) => {
    waiting.push(() => {
      void readMountDiff({ worktreePath, baseBranch })
        .then(resolve, () => resolve(null))
        .finally(finishOne);
    });
  });
  cachedByTarget.set(key, { revision, readAt: Date.now(), request });
  startNext();
  return request;
};
