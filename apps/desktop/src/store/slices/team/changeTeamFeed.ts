import type { WorkspaceId } from '@goodboy/types';
import type { SetFn } from '../../slice-types';
import type { TeamFeed, TeamKept } from './state';
import { teamFeedOf } from './teamFeedOf';

type Params = {
  readonly set: SetFn;
  readonly workspaceId: WorkspaceId;
  readonly channels?: (feed: TeamFeed) => TeamFeed['channels'];
  readonly kept?: TeamKept;
  readonly now: number;
};

export const changeTeamFeed = ({ set, workspaceId, channels, kept, now }: Params): void => {
  set((state) => {
    const feed = state.teamFeeds[workspaceId];
    if (feed === undefined) {
      return {};
    }
    const next = teamFeedOf({
      workspaceId,
      person: feed.person,
      channels: channels === undefined ? feed.channels : channels(feed),
      kept: kept ?? feed,
      now,
      previous: feed,
    });
    return { teamFeeds: { ...state.teamFeeds, [workspaceId]: next } };
  });
};
