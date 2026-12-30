import type { AppStore } from '../../store/store';
import { sessionTitle } from '../../shared/utils/sessionTitle';
import { isOpenTrackerTask } from '../commands/answers/isOpenTrackerTask';
import { trackerItemsOf } from '../commands/answers/trackerItemsOf';

type Params = {
  readonly state: AppStore;
};

export type SpokenNames = {
  readonly projects: ReadonlyArray<string>;
  readonly branches: ReadonlyArray<string>;
  readonly sessionTitles: ReadonlyArray<string>;
  readonly taskTitles: ReadonlyArray<string>;
  readonly words: ReadonlyArray<string>;
};

export const spokenNamesOf = ({ state }: Params): SpokenNames => {
  const sessions = state.sessions
    .filter(
      (session) => session.workspaceId === state.currentWorkspaceId && session.deletedAt == null,
    )
    .sort((left, right) =>
      (right.lastOpenedAt ?? right.updatedAt).localeCompare(left.lastOpenedAt ?? left.updatedAt),
    );
  return {
    projects: state.projects
      .filter((project) => project.workspaceId === state.currentWorkspaceId)
      .map((project) => project.name),
    branches: sessions
      .flatMap((session) => state.sessionPhaseRuns[session.id] ?? [])
      .map((agent) => agent.branch?.trim() ?? '')
      .filter((branch) => branch.length > 0),
    sessionTitles: sessions.map((session) => sessionTitle({ session }).trim()),
    taskTitles: trackerItemsOf({ state })
      .filter(({ record }) => isOpenTrackerTask({ record }))
      .map(({ record }) => record.title.trim()),
    words: [...state.voiceWords]
      .sort((left, right) => right.usedAt - left.usedAt)
      .map(({ word }) => word),
  };
};
