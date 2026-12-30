import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import type { WorkspaceId } from '@goodboy/types';
import { invokeCommand } from '../../shared/lib/invokeCommand';
import type { TeamSnapshot } from './rows/teamSnapshot';

type TeamPerson = {
  readonly teamId: string;
  readonly userId: string;
};

type TeamChanged = TeamPerson & {
  readonly channelId: string;
  readonly revision: number;
};

type WatchParams = {
  readonly workspaceId: WorkspaceId | null;
};

type OpenThreadParams = {
  readonly workspaceId: WorkspaceId;
  readonly channelId: string;
  readonly threadTs: string | null;
};

type SnapshotParams = {
  readonly workspaceId: WorkspaceId;
  readonly channelId: string | null;
};

type ChangedParams = {
  readonly onChanged: (changed: TeamChanged) => void;
};

export const teamReader = {
  watch: ({ workspaceId }: WatchParams): Promise<TeamPerson | null> =>
    invokeCommand<TeamPerson | null>('slack_reader_watch', { workspaceId }),
  openThread: async ({ workspaceId, channelId, threadTs }: OpenThreadParams): Promise<void> => {
    await invokeCommand('slack_reader_open_thread', { workspaceId, channelId, threadTs });
  },
  snapshot: ({ workspaceId, channelId }: SnapshotParams): Promise<TeamSnapshot | null> =>
    invokeCommand<TeamSnapshot | null>('slack_snapshot', { workspaceId, channelId }),
  onChanged: ({ onChanged }: ChangedParams): Promise<UnlistenFn> =>
    listen<TeamChanged>('slack-changed', ({ payload }) => onChanged(payload)),
};
