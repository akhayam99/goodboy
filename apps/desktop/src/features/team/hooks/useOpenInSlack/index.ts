import type { TeamThreadKey, WorkspaceId } from '@goodboy/types';
import { useCallback } from 'react';
import { useAppStore } from '../../../../store';
import { NOTHING_CHANGED } from '../../../../store/slices/notifications/errorRecovery';
import { slackGetPermalink } from '../../../integrations/slack/client';
import { openLinkOrThrow } from '../../../open/openLinkOrThrow';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly thread: TeamThreadKey;
};

export const useOpenInSlack = ({
  workspaceId,
  thread: { channelId, threadTs },
}: Params): (() => Promise<void>) =>
  useCallback(async () => {
    try {
      const url = await slackGetPermalink({ workspaceId, channelId, messageTs: threadTs });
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
