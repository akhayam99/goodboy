import { folderPlaceIdOf } from '@goodboy/core/auto';
import type { GetFn } from '../../../slice-types';
import { taskFolderCandidates } from '../../../slices/project-mounts/taskFolderCandidates';
import { sessionById } from '../../../slices/sessions/sessionIndex';
import { taskLinkedProjectIds } from '../../../slices/sessions/taskLinkedProjectIds';
import type { ReadTaskPlacesParams, TaskPlaces } from './placePorts';

type Params = ReadTaskPlacesParams & Readonly<{ get: GetFn }>;

export const readTaskPlaces = ({ get, sessionId, text }: Params): TaskPlaces => {
  const state = get();
  const session = sessionById(state.sessions, sessionId);
  if (session === undefined) {
    return { namedPlaceIds: [], isRepositoryNamed: false, hasRepositories: false };
  }
  const projects = state.projects.filter(
    (project) =>
      project.workspaceId === session.workspaceId && project.disconnectedAt === undefined,
  );
  const named = taskFolderCandidates({
    projects,
    pinnedProjectIds: [],
    linkedProjectIds: taskLinkedProjectIds({
      state,
      workspaceId: session.workspaceId,
      tasks: state.sessionExternalTasks[sessionId] ?? [],
      projects,
    }),
    text,
  });
  return {
    namedPlaceIds: named
      .filter((project) => project.kind === 'folder')
      .map((project) => folderPlaceIdOf({ projectId: project.id })),
    isRepositoryNamed: named.some((project) => project.kind === 'repo'),
    hasRepositories: projects.some((project) => project.kind === 'repo'),
  };
};
