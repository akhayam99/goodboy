import type { TeamThreadKey, WorkspaceId } from '@goodboy/types';
import { useCallback } from 'react';
import { useAppStore } from '../../../../store';
import { NOTHING_CHANGED } from '../../../../store/slices/notifications/errorRecovery';
import { slackGetPermalink } from '../../../integrations/slack/client';
import { openLinkOrThrow } from '../../../open/openLinkOrThrow';
import { TEAM_TALK } from '../../rows/TEAM_TALK';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly thread: TeamThreadKey;
};

export const useOpenInSlack = ({
  workspaceId,
  thread: { channelId, threadTs },
}: Params): (() => Promise<void>) =>
  useCallback(async () => {
    const row = useAppStore
      .getState()
      .teamFeeds[workspaceId]?.rows.find(
        (candidate) => candidate.channelId === channelId && candidate.threadTs === threadTs,
      );
    const messageTs = threadTs === TEAM_TALK ? (row?.lastTs ?? threadTs) : threadTs;
    try {
      const url = await slackGetPermalink({ workspaceId, channelId, messageTs });
      await openLinkOrThrow({ url, sessionId: null, place: 'outside' });
    } catch (error: unknown) {
      await useAppStore.getState().reportError({
        title: "Couldn't open Slack",
        error,
        recovery: NOTHING_CHANGED,
        workspaceId,
      });
    }
  }, [workspaceId, channelId, threadTs]);
