import type { SessionProjectMount } from '@goodboy/types';
import { gitCommonDirectory, worktreeGitDirectory } from '../../../features/worktree/worktree';

type MountsParams = {
  readonly mounts: ReadonlyArray<SessionProjectMount>;
};

type WorktreePathsParams = {
  readonly worktreePaths: ReadonlyArray<string>;
};

type BuildParams = {
  readonly mounts: ReadonlyArray<SessionProjectMount>;
  readonly workingDir: string;
  readonly gitDirs: ReadonlyMap<string, string>;
  readonly worktreeGitDirs: ReadonlyMap<string, string>;
};

export const isTurnWritableMount = (mount: SessionProjectMount): boolean =>
  mount.branch !== '' && mount.isAttached !== false && mount.worktreePath !== '';

export const repoRootsForTurn = ({
  mounts,
}: {
  readonly mounts: ReadonlyArray<SessionProjectMount>;
}): ReadonlyArray<string> =>
  Array.from(new Set(mounts.filter(isTurnWritableMount).map((mount) => mount.repoRoot)));

export const worktreePathsForTurn = ({ mounts }: MountsParams): ReadonlyArray<string> =>
  Array.from(new Set(mounts.filter(isTurnWritableMount).map((mount) => mount.worktreePath)));

export const buildTurnWritableRoots = ({
  mounts,
  workingDir,
  gitDirs,
  worktreeGitDirs,
}: BuildParams): ReadonlyArray<string> => {
  const writable = mounts.filter(isTurnWritableMount);
  const siblings = writable
    .filter((mount) => mount.worktreePath !== workingDir)
    .map((mount) => mount.worktreePath);
  const metadata = writable.map((mount) => gitDirs.get(mount.repoRoot) ?? `${mount.repoRoot}/.git`);
  const ownMetadata = writable.flatMap((mount) => {
    const found = worktreeGitDirs.get(mount.worktreePath);
    return found === undefined ? [] : [found];
  });
  return Array.from(new Set([...siblings, ...metadata, ...ownMetadata]));
};

type ReadRootsParams = {
  readonly mounts: ReadonlyArray<SessionProjectMount>;
  readonly workingDir: string;
};

export const buildTurnReadRoots = ({
  mounts,
  workingDir,
}: ReadRootsParams): ReadonlyArray<string> =>
  Array.from(new Set(mounts.flatMap((mount) => [mount.worktreePath, mount.repoRoot]))).filter(
    (root) => root !== '' && root !== workingDir,
  );

type DirRead = Readonly<{
  path: string;
  dir: Promise<string | null>;
}>;

type FoundParams = {
  readonly reads: ReadonlyArray<DirRead>;
};

const foundDirs = async ({ reads }: FoundParams): Promise<ReadonlyMap<string, string>> => {
  const found = await Promise.allSettled(reads.map(({ dir }) => dir));
  return new Map(
    reads.flatMap(({ path }, index) => {
      const read = found[index];
      return read?.status === 'fulfilled' && read.value !== null && read.value !== ''
        ? [[path, read.value] as const]
        : [];
    }),
  );
};

type RepoRootsParams = {
  readonly repoRoots: ReadonlyArray<string>;
};

export const resolveGitCommonDirs = ({
  repoRoots,
}: RepoRootsParams): Promise<ReadonlyMap<string, string>> =>
  foundDirs({
    reads: repoRoots.map((path) => ({ path, dir: gitCommonDirectory({ repoPath: path }) })),
  });

export const resolveWorktreeGitDirs = ({
  worktreePaths,
}: WorktreePathsParams): Promise<ReadonlyMap<string, string>> =>
  foundDirs({
    reads: worktreePaths.map((path) => ({
      path,
      dir: worktreeGitDirectory({ worktreePath: path }),
    })),
  });
