import type { SessionProjectMount } from '@goodboy/types';

export type ExploreRow = {
  readonly id: string;
  readonly label: string;
  readonly isCurrent: boolean;
  readonly onSelect: () => void;
};

export type ExploreGroup = {
  readonly id: string;
  readonly label: string;
  readonly rows: ReadonlyArray<ExploreRow>;
};

type Params = {
  readonly mounts: ReadonlyArray<SessionProjectMount>;
  readonly currentPath: string | null;
  readonly onSelect: (mount: SessionProjectMount) => void;
};

export const exploreGroupsOf = ({
  mounts,
  currentPath,
  onSelect,
}: Params): ReadonlyArray<ExploreGroup> => {
  const repos = [...new Set(mounts.map((mount) => mount.mountName))];
  return repos.map((repo) => ({
    id: repo,
    label: repo,
    rows: mounts
      .filter((mount) => mount.mountName === repo)
      .map((mount) => ({
        id: mount.worktreePath,
        label: mount.branch === '' ? mount.mountName : mount.branch,
        isCurrent: mount.worktreePath === currentPath,
        onSelect: () => onSelect(mount),
      })),
  }));
};
