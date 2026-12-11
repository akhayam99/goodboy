import { useShallow } from 'zustand/react/shallow';
import type { BaseDivergence, Project, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { workspaceReposOf } from '../../../../store/slices/repo-divergence/workspaceReposOf';

export type RepoEntryOf = {
  readonly project: Project;
  readonly report: BaseDivergence | undefined;
};

type Params = {
  readonly workspaceId: WorkspaceId | null;
};

export const useRepoEntries = ({ workspaceId }: Params): ReadonlyArray<RepoEntryOf> => {
  const projects = useAppStore(
    useShallow((state) =>
      workspaceId === null ? [] : workspaceReposOf({ projects: state.projects, workspaceId }),
    ),
  );
  const reports = useAppStore(
    useShallow((state) => projects.map((project) => state.repoDivergence[project.id])),
  );
  return projects.map((project, index) => ({ project, report: reports[index] }));
};
