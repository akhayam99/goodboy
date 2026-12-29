import type { WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../../../store/store';
import { parseSlackThreadExternalId } from '../threadFormulas';

type Params = {
  readonly state: Pick<AppStore, 'sessions' | 'sessionExternalTasks'>;
  readonly workspaceId: WorkspaceId;
};

export const slackTiedChannels = ({ state, workspaceId }: Params): ReadonlyArray<string> => [
  ...new Set(
    state.sessions
      .filter((session) => session.workspaceId === workspaceId)
      .flatMap((session) => state.sessionExternalTasks[session.id] ?? [])
      .flatMap(({ provider, externalId }) => {
        const thread = provider === 'slack' ? parseSlackThreadExternalId({ externalId }) : null;
        return thread === null ? [] : [thread.channelId];
      }),
  ),
];
