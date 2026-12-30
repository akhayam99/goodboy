import { meetingTokensOf } from '@goodboy/db/meetings';
import type { WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { teamAgentRepliesOf } from '../rows/teamAgentRepliesOf';
import { teamNamedWhyOf } from '../rows/teamNamedWhyOf';
import type { TeamRow, TeamThreadMessage } from '../rows/teamRowTypes';
import { teamThreadsOf } from '../rows/teamThreadsOf';
import { teamFaceOf } from '../view/teamFaceOf';
import type { TeamWords } from '../view/teamWordsTypes';
import { isChannelNamed } from './isChannelNamed';
import { isSaidWithin, type SaidRange } from './isSaidWithin';
import { openChannelsOf } from './openChannelsOf';
import type { OpenThreadHit } from './openThreadHitsOf';
import { tokensSaidOf } from './tokensSaidOf';

type Params = {
  readonly state: Pick<AppStore, 'workspaceIntegrations' | 'teamFeeds'>;
  readonly workspaceId: WorkspaceId;
  readonly words: TeamWords;
  readonly query: string;
  readonly channelName: string;
  readonly range: SaidRange;
};

type NamedHit = OpenThreadHit & { readonly namedAt: number };

type MessageParams = { readonly message: TeamThreadMessage };

export const namedThreadHitsOf = ({
  state,
  workspaceId,
  words,
  query,
  channelName,
  range,
}: Params): ReadonlyArray<NamedHit> => {
  const feed = state.teamFeeds[workspaceId];
  if (feed === undefined) {
    return [];
  }
  const { userId } = feed.person;
  const { myGroupIds } = feed.reach;
  const writes = feed.agentWrites;
  const tokens = meetingTokensOf({ text: query });
  const rows = new Map(feed.rows.map((row) => [`${row.channelId}:${row.threadTs}`, row]));
  const isAsked = ({ message }: MessageParams): boolean => {
    const { name } = teamFaceOf({ person: message, words });
    const text = [name, message.text, ...message.fileNames].join(' ');
    return tokensSaidOf({ text, tokens }).length * 2 >= tokens.length;
  };
  const channels = openChannelsOf({ state, workspaceId }).filter(
    (channel) =>
      !channel.isFound && (channelName === '' || isChannelNamed({ channel, channelName })),
  );
  const hits = channels
    .flatMap((channel) => {
      const agentReplies = teamAgentRepliesOf({ channel, userId, writes });
      return teamThreadsOf({ channel, userId, writes, agentReplies }).flatMap(
        ({ threadTs, messages }): ReadonlyArray<NamedHit> => {
          const row = rows.get(`${channel.channelId}:${threadTs}`);
          if (row === undefined) {
            return [];
          }
          return messages
            .filter(
              (message) =>
                message.author === 'person' &&
                isSaidWithin({ message, range }) &&
                teamNamedWhyOf({ text: message.text, userId, myGroupIds }) !== null &&
                isAsked({ message }),
            )
            .map((message) => ({
              row,
              channel,
              person: message,
              text: message.text,
              fileNames: message.fileNames,
              namedAt: Number(message.ts) * 1000,
            }));
        },
      );
    })
    .sort((left, right) => right.namedAt - left.namedAt);
  const seen = new Set<TeamRow>();
  const isFirst = hits.map(({ row }) => {
    const isNew = !seen.has(row);
    seen.add(row);
    return isNew;
  });
  return [
    ...hits.filter((_, index) => isFirst[index] === true),
    ...hits.filter((_, index) => isFirst[index] !== true),
  ];
};
