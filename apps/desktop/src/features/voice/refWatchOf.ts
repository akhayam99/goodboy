import type { VoiceFocusRef } from '@goodboy/types';
import type { AppStore } from '../../store/store';

type Params = {
  readonly ref: VoiceFocusRef;
  readonly state: AppStore;
};

const NOTHING: ReadonlyArray<unknown> = [];

export const refWatchOf = ({ ref, state }: Params): ReadonlyArray<unknown> => {
  if (ref.kind === 'task') {
    return [state.trackerSources, state.currentWorkspaceId];
  }
  if (ref.kind === 'pullRequest') {
    return [
      state.sessions,
      state.projects,
      state.sessionMounts,
      state.sessionProjectMounts,
      state.sessionActiveMount,
      state.sessionActiveProject,
      state.sessionGithub,
      state.mountGithub,
      state.mountPrLinks,
      state.mountRequests,
      state.trackerSources,
      state.currentWorkspaceId,
    ];
  }
  return NOTHING;
};
