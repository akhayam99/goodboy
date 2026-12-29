import type { WorkspaceId } from '@goodboy/types';
import { useEffect, useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../../../store';
import { useSlackEmoji } from '../../../integrations/slack/hooks/useSlackEmoji';
import { slackUserNames } from '../../../integrations/slack/nameMaps';
import type { TeamWords } from '../../view/teamWordsTypes';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly isConnected: boolean;
};

export const useTeamWords = ({ workspaceId, isConnected }: Params): TeamWords | null => {
  const users = useAppStore((state) => state.slackUsers[workspaceId] ?? null);
  const channelIds = useAppStore(
    useShallow((state) =>
      (state.teamFeeds[workspaceId]?.channels ?? []).map((channel) => channel.channelId),
    ),
  );
  const names = useAppStore(
    useShallow((state) =>
      (state.teamFeeds[workspaceId]?.channels ?? []).map((channel) => channel.name),
    ),
  );
  const refreshSlackUsers = useAppStore((state) => state.refreshSlackUsers);
  const emoji = useSlackEmoji();

  useEffect(() => {
    if (isConnected) {
      void refreshSlackUsers({ workspaceId });
    }
  }, [refreshSlackUsers, workspaceId, isConnected]);

  return useMemo(() => {
    if (users === null || emoji === null) {
      return null;
    }
    return {
      people: new Map(users.map(({ id, name, avatarUrl }) => [id, { name, avatarUrl }])),
      userNames: slackUserNames({ users }),
      channelNames: new Map(channelIds.map((id, index) => [id, names[index] ?? ''])),
      emoji,
    };
  }, [users, emoji, channelIds, names]);
};
