import { useShallow } from 'zustand/react/shallow';
import type { Project, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { projectById } from '../../../../store/slices/projects/projectIndex';
import { projectNewBranchEventOf } from '../../../actions/kinds/project';
import { ProjectWorktreesForProject } from '../../../storage/ProjectWorktreesForProject';
import { sessionProjectIdsOf } from '../../sessionProjectIdsOf';
import { MountActionsMenu } from '../SessionOverviewPane/ProjectMountRows/MountActionsMenu';
import { NewBranchMountAction } from '../SessionOverviewPane/ProjectMountRows/NewBranchMountAction';

type Props = {
  readonly sessionId: SessionId;
};

export const ProjectPopovers = ({ sessionId }: Props) => {
  const projects = useAppStore(
    useShallow((state) =>
      sessionProjectIdsOf({ state, sessionId }).flatMap((projectId): ReadonlyArray<Project> => {
        const project = projectById(state.projects, projectId);
        return project === undefined ? [] : [project];
      }),
    ),
  );
  if (projects.length === 0) {
    return null;
  }
  return (
    <div data-project-popovers="" className="absolute right-0 top-7 flex">
      {projects.map((project) => (
        <span key={project.id} className="flex">
          <MountActionsMenu
            sessionId={sessionId}
            projectId={project.id}
            workspaceId={project.workspaceId}
            projectName={project.name}
            worktreePath={project.rootPath}
            isTriggerShown={false}
          />
          <NewBranchMountAction
            sessionId={sessionId}
            projectId={project.id}
            projectName={project.name}
            presentation="host"
            openEvent={projectNewBranchEventOf({ sessionId, projectId: project.id })}
          />
          <ProjectWorktreesForProject
            projectId={project.id}
            projectName={project.name}
            hostSessionId={sessionId}
          />
        </span>
      ))}
    </div>
  );
};
