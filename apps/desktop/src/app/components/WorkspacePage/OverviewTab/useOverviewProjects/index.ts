import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { Project, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';

type Params = {
  readonly workspaceId: WorkspaceId;
};

export const useOverviewProjects = ({ workspaceId }: Params): ReadonlyArray<Project> => {
  const projects = useAppStore(
    useShallow((state) =>
      state.projects.filter(
        (project) => project.workspaceId === workspaceId && project.disconnectedAt === undefined,
      ),
    ),
  );
  return useMemo(
    () =>
      [...projects].sort(
        (a, b) => Number(b.starredAt !== undefined) - Number(a.starredAt !== undefined),
      ),
    [projects],
  );
};
