import type { Project, SessionProjectMount } from '@goodboy/types';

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

type SelectParams = {
  readonly path: string;
};

type Params = {
  readonly mounts: ReadonlyArray<SessionProjectMount>;
  readonly folders: ReadonlyArray<Project>;
  readonly currentPath: string | null;
  readonly onSelect: (params: SelectParams) => void;
};

const FOLDERS_LABEL = 'Folders';

export const exploreGroupsOf = ({
  mounts,
  folders,
  currentPath,
  onSelect,
}: Params): ReadonlyArray<ExploreGroup> => {
  const repos = [...new Set(mounts.map((mount) => mount.mountName))];
  const groups = repos.map((repo) => ({
    id: repo,
    label: repo,
    rows: mounts
      .filter((mount) => mount.mountName === repo)
      .map((mount) => ({
        id: mount.worktreePath,
        label: mount.branch === '' ? mount.mountName : mount.branch,
        isCurrent: mount.worktreePath === currentPath,
        onSelect: () => onSelect({ path: mount.worktreePath }),
      })),
  }));
  if (folders.length === 0) {
    return groups;
  }
  return [
    ...groups,
    {
      id: FOLDERS_LABEL,
      label: FOLDERS_LABEL,
      rows: folders.map((folder) => ({
        id: folder.rootPath,
        label: folder.name,
        isCurrent: folder.rootPath === currentPath,
        onSelect: () => onSelect({ path: folder.rootPath }),
      })),
    },
  ];
};
