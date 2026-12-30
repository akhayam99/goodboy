import type { WorkspaceId } from '@goodboy/types';
import { loadSlackEmoji } from '../../../shared/slackEmoji/loadSlackEmoji';
import type { SlackEmojiTable } from '../../../shared/slackEmoji/slackEmojiOf';
import { useAppStore } from '../../../store';
import { teamWordsOf } from '../view/teamWordsOf';
import type { TeamWords } from '../view/teamWordsTypes';

type Params = {
  readonly workspaceId: WorkspaceId;
};

const NO_EMOJI: SlackEmojiTable = new Map();
const CLOSED_NAME = 'a-private-channel';

export const loadOpenWords = async ({ workspaceId }: Params): Promise<TeamWords> => {
  const { slackUsers, refreshSlackUsers } = useAppStore.getState();
  const known = slackUsers[workspaceId] ?? [];
  const [emoji] = await Promise.all([
    loadSlackEmoji().catch(() => NO_EMOJI),
    known.length > 0 ? null : refreshSlackUsers({ workspaceId }),
  ]);
  const state = useAppStore.getState();
  return teamWordsOf({
    users: state.slackUsers[workspaceId] ?? [],
    channels: (state.teamFeeds[workspaceId]?.channels ?? []).map(({ channelId, name, kind }) => ({
      channelId,
      name: kind === 'public' ? name : CLOSED_NAME,
      talk: { kind, userIds: [] },
    })),
    emoji,
  });
};
