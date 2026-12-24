import type { WorkspaceId } from '@goodboy/types';
import { countNoun } from '../../../../shared/utils/countNoun';
import { workspaceReposOf } from '../../../../store/slices/repo-divergence/workspaceReposOf';
import type { LookBase } from './lookParams';

type Params = LookBase & {
  readonly workspaceId: WorkspaceId | null;
};

const MAX_ROWS = 12;

export const lookProjects = ({ state, handles, workspaceId }: Params) => {
  const repos =
    workspaceId === null ? [] : workspaceReposOf({ projects: state.projects, workspaceId });
  const rows = repos.slice(0, MAX_ROWS).map((project) => {
    const report = state.repoDivergence[project.id];
    const sessions = state.sessions.filter(
      (session) =>
        session.workspaceId === workspaceId &&
        (state.sessionProjectMounts[session.id] ?? []).some(
          (mount) => mount.projectId === project.id,
        ),
    );
    return {
      handle: handles.handleOf({ kind: 'project', value: project.id }),
      name: project.name,
      main: report?.base ?? project.baseBranch ?? null,
      branch: report?.checkoutBranch ?? null,
      mainState: report?.state ?? 'unknown',
      behindMain: report === undefined ? null : report.behind,
      isDirty: report === undefined ? null : report.uncommitted > 0,
      sessions: sessions.length,
    };
  });
  return {
    count: repos.length,
    projects: rows,
    concluded: countNoun({ count: repos.length, one: 'project' }),
  };
};
