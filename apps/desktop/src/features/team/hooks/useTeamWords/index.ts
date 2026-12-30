import type { WorkspaceId } from '@goodboy/types';
import { useEffect, useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../../../store';
import { startPoll } from '../../../../shared/lib/usePoll/startPoll';
import { useSlackEmoji } from '../../../../shared/hooks/useSlackEmoji';
import { slackUserNames } from '../../../integrations/slack/nameMaps';
import { teamTalkWithOf } from '../../view/teamTalkWithOf';
import type { TeamWords } from '../../view/teamWordsTypes';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly isConnected: boolean;
};

const EVERY_MINUTE_MS = 60_000;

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
  const talks = useAppStore(
    useShallow((state) =>
      (state.teamFeeds[workspaceId]?.channels ?? []).map(({ kind, withUserIds }) =>
        [kind, ...withUserIds].join(' '),
      ),
    ),
  );
  const refreshSlackUsers = useAppStore((state) => state.refreshSlackUsers);
  const emoji = useSlackEmoji();

  useEffect(() => {
    if (isConnected) {
      void refreshSlackUsers({ workspaceId });
    }
  }, [refreshSlackUsers, workspaceId, isConnected]);

  const isNameless = users !== null && users.length === 0;
  useEffect(() => {
    if (!isConnected || !isNameless) {
      return;
    }
    return startPoll({
      run: () => void refreshSlackUsers({ workspaceId }),
      everyMs: EVERY_MINUTE_MS,
      gate: 'visible',
      isImmediate: false,
    });
  }, [refreshSlackUsers, workspaceId, isConnected, isNameless]);

  return useMemo(() => {
    if (users === null || emoji === null) {
      return null;
    }
    return {
      people: new Map(users.map(({ id, name, avatarUrl }) => [id, { name, avatarUrl }])),
      userNames: slackUserNames({ users }),
      channelNames: new Map(channelIds.map((id, index) => [id, names[index] ?? ''])),
      channelWith: new Map(
        channelIds.map((id, index) => [id, teamTalkWithOf({ line: talks[index] ?? '' })]),
      ),
      emoji,
    };
  }, [users, emoji, channelIds, names, talks]);
};
