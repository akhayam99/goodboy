import type { TeamThreadKey, WorkspaceId } from '@goodboy/types';
import { useCallback, useEffect, useMemo } from 'react';
import { useAppStore } from '../../../../store';
import { teamAgentRepliesOf } from '../../rows/teamAgentRepliesOf';
import type { TeamThreadView } from '../../rows/teamRowTypes';
import type { TeamChannel } from '../../rows/teamSnapshot';
import { teamThreadsOf } from '../../rows/teamThreadsOf';
import { teamThreadTsOf } from '../../rows/teamThreadTsOf';
import { TEAM_TALK } from '../../rows/TEAM_TALK';
import { openTeamThread } from '../../openTeamThread';
import { retryTeamRead } from '../../retryTeamRead';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly thread: TeamThreadKey;
};

type ThreadRead = {
  readonly channel: TeamChannel | null;
  readonly view: TeamThreadView | null;
  readonly failure: string | null;
  readonly readAgain: () => void;
  readonly retry: () => Promise<void>;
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
  const teamFailure = useAppStore((state) => state.teamFailures[workspaceId] ?? null);
  const threadFailure = useAppStore(
    (state) =>
      state.teamFeeds[workspaceId]?.threadFailures.find(
        (failed) => failed.channelId === channelId && failed.threadTs === threadTs,
      )?.kind ?? null,
  );
  const isWatched = writes !== null && teamFailure === null;
  const isHeld =
    threadTs === TEAM_TALK
      ? channel !== null && channel.readAt !== null
      : channel?.threads.some((held) => held.threadTs === threadTs) === true;

  useEffect(() => {
    if (!isWatched) {
      return;
    }
    void openTeamThread({ workspaceId, channelId, threadTs });
    return () => void openTeamThread({ workspaceId, channelId, threadTs: null });
  }, [workspaceId, channelId, threadTs, isWatched]);

  const view = useMemo(() => {
    if (channel === null || writes === null) {
      return null;
    }
    const agentReplies = teamAgentRepliesOf({ channel, userId, writes });
    const own: TeamChannel = {
      ...channel,
      messages: channel.messages.filter(
        (message) => teamThreadTsOf({ channel, message }) === threadTs,
      ),
      threads: channel.threads.filter((candidate) => candidate.threadTs === threadTs),
    };
    const [found] = teamThreadsOf({ channel: own, userId, writes, agentReplies });
    return found ?? null;
  }, [channel, writes, userId, threadTs]);

  const readAgain = useCallback(
    () => void openTeamThread({ workspaceId, channelId, threadTs }),
    [workspaceId, channelId, threadTs],
  );
  const retry = useCallback(async () => {
    await Promise.all([
      openTeamThread({ workspaceId, channelId, threadTs: null }),
      openTeamThread({ workspaceId, channelId, threadTs }),
    ]);
    await retryTeamRead({ workspaceId });
  }, [workspaceId, channelId, threadTs]);

  return {
    channel,
    view,
    failure: isHeld ? null : (threadFailure ?? teamFailure),
    readAgain,
    retry,
  };
};
