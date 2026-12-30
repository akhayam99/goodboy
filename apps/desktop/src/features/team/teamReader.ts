import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import type { WorkspaceId } from '@goodboy/types';
import { invokeCommand } from '../../shared/lib/invokeCommand';
import type { TeamMessage, TeamSnapshot } from './rows/teamSnapshot';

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

type PublicChannelsParams = {
  readonly workspaceId: WorkspaceId;
  readonly channelIds: ReadonlyArray<string>;
};

type PublicChannels = TeamPerson & {
  readonly publicIds: ReadonlyArray<string>;
  readonly unsureIds: ReadonlyArray<string>;
};

type PublicThreadParams = {
  readonly workspaceId: WorkspaceId;
  readonly channelId: string;
  readonly threadTs: string;
};

type PublicThread = TeamPerson & {
  readonly messages: ReadonlyArray<TeamMessage> | null;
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
  publicChannels: ({
    workspaceId,
    channelIds,
  }: PublicChannelsParams): Promise<PublicChannels | null> =>
    invokeCommand<PublicChannels | null>('slack_public_channels', { workspaceId, channelIds }),
  publicThread: ({
    workspaceId,
    channelId,
    threadTs,
  }: PublicThreadParams): Promise<PublicThread | null> =>
    invokeCommand<PublicThread | null>('slack_public_thread', {
      workspaceId,
      channelId,
      threadTs,
    }),
  onChanged: ({ onChanged }: ChangedParams): Promise<UnlistenFn> =>
    listen<TeamChanged>('slack-changed', ({ payload }) => onChanged(payload)),
};
