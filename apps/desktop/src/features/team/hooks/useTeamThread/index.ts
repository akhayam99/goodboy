import type { TeamThreadKey, WorkspaceId } from '@goodboy/types';
import { useCallback, useEffect, useMemo } from 'react';
import { useAppStore } from '../../../../store';
import { teamAgentRepliesOf } from '../../rows/teamAgentRepliesOf';
import type { TeamThreadView } from '../../rows/teamRowTypes';
import type { TeamChannel } from '../../rows/teamSnapshot';
import { teamThreadsOf } from '../../rows/teamThreadsOf';
import { teamReader } from '../../teamReader';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly thread: TeamThreadKey;
};

type ThreadRead = {
  readonly channel: TeamChannel | null;
  readonly view: TeamThreadView | null;
  readonly readAgain: () => void;
};

type OpenParams = {
  readonly workspaceId: WorkspaceId;
  readonly channelId: string;
  readonly threadTs: string | null;
};

const openThread = ({ workspaceId, channelId, threadTs }: OpenParams): void => {
  void teamReader
    .openThread({ workspaceId, channelId, threadTs })
    .catch((error: unknown) => console.warn('opening a Slack thread failed', error));
};

export const useTeamThread = ({
  workspaceId,
  thread: { channelId, threadTs },
}: Params): ThreadRead => {
  const channel = useAppStore(
    (state) =>
      state.teamFeeds[workspaceId]?.channels.find(
        (candidate) => candidate.channelId === channelId,
      ) ?? null,
  );
  const userId = useAppStore((state) => state.teamFeeds[workspaceId]?.person.userId ?? '');
  const writes = useAppStore((state) => state.teamFeeds[workspaceId]?.agentWrites ?? null);
  const hasFeed = writes !== null;

  useEffect(() => {
    if (!hasFeed) {
      return;
    }
    openThread({ workspaceId, channelId, threadTs });
    return () => openThread({ workspaceId, channelId, threadTs: null });
  }, [workspaceId, channelId, threadTs, hasFeed]);

  const view = useMemo(() => {
    if (channel === null || writes === null) {
      return null;
    }
    const agentReplies = teamAgentRepliesOf({ channel, userId, writes });
    const own: TeamChannel = {
      ...channel,
      messages: channel.messages.filter((message) => (message.threadTs ?? message.ts) === threadTs),
      threads: channel.threads.filter((candidate) => candidate.threadTs === threadTs),
    };
    const [found] = teamThreadsOf({ channel: own, userId, writes, agentReplies });
    return found ?? null;
  }, [channel, writes, userId, threadTs]);

  const readAgain = useCallback(
    () => openThread({ workspaceId, channelId, threadTs }),
    [workspaceId, channelId, threadTs],
  );

  return { channel, view, readAgain };
};
