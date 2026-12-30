import { isTokenInWord, meetingTokensOf, wordsOf } from '@goodboy/db/meetings';
import type { WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import type { TeamRow, TeamRowPerson } from '../rows/teamRowTypes';
import type { TeamChannel, TeamMessage } from '../rows/teamSnapshot';
import { teamThreadTsOf } from '../rows/teamThreadTsOf';
import { teamFaceOf } from '../view/teamFaceOf';
import type { TeamWords } from '../view/teamWordsTypes';
import { isChannelNamed } from './isChannelNamed';
import { openChannelsOf } from './openChannelsOf';

type Params = {
  readonly state: Pick<AppStore, 'workspaceIntegrations' | 'teamFeeds'>;
  readonly workspaceId: WorkspaceId;
  readonly words: TeamWords;
  readonly query: string;
  readonly channelName: string;
  readonly isWaiting: boolean;
};

export type OpenThreadHit = {
  readonly row: TeamRow;
  readonly channel: TeamChannel;
  readonly person: TeamRowPerson;
  readonly text: string;
  readonly fileNames: ReadonlyArray<string>;
};

type Scored = OpenThreadHit & { readonly score: number };

type ChannelParams = { readonly channel: TeamChannel };

type TokenParams = {
  readonly text: string;
  readonly tokens: ReadonlyArray<string>;
};

type RowParams = {
  readonly row: TeamRow;
  readonly channel: TeamChannel;
};

const tokensIn = ({ text, tokens }: TokenParams): ReadonlyArray<string> => {
  const words = wordsOf({ text });
  return tokens.filter((token) => words.some((word) => isTokenInWord({ token, word })));
};

const messagesByThread = ({
  channel,
}: ChannelParams): ReadonlyMap<string, ReadonlyArray<TeamMessage>> => {
  const threads = new Map<string, Map<string, TeamMessage>>();
  const all = [...channel.messages, ...channel.threads.flatMap(({ messages }) => messages)];
  all.forEach((message) => {
    const threadTs = teamThreadTsOf({ channel, message });
    const known = threads.get(threadTs) ?? new Map<string, TeamMessage>();
    known.set(message.ts, message);
    threads.set(threadTs, known);
  });
  return new Map(
    [...threads].map(([threadTs, messages]) => [
      threadTs,
      [...messages.values()].sort((left, right) => (left.ts > right.ts ? -1 : 1)),
    ]),
  );
};

const plainHitOf = ({ row, channel }: RowParams): Scored => ({
  row,
  channel,
  person: row.person,
  text: row.reasonText ?? row.title,
  fileNames: row.reasonText === null ? row.titleFiles : [],
  score: 0,
});

export const openThreadHitsOf = ({
  state,
  workspaceId,
  words,
  query,
  channelName,
  isWaiting,
}: Params): ReadonlyArray<OpenThreadHit> => {
  const channels = new Map(
    openChannelsOf({ state, workspaceId })
      .filter((channel) => channelName === '' || isChannelNamed({ channel, channelName }))
      .map((channel) => [channel.channelId, channel]),
  );
  const tokens = meetingTokensOf({ text: query });
  const threads = new Map(
    tokens.length === 0
      ? []
      : [...channels].map(([channelId, channel]) => [channelId, messagesByThread({ channel })]),
  );
  const hits = (state.teamFeeds[workspaceId]?.rows ?? []).flatMap((row): ReadonlyArray<Scored> => {
    const channel = channels.get(row.channelId);
    if (channel === undefined || row.kind === 'direct' || row.isFound) {
      return [];
    }
    if (isWaiting && row.place !== 'forYou') {
      return [];
    }
    if (tokens.length === 0) {
      return [plainHitOf({ row, channel })];
    }
    const found = new Set<string>();
    let best: { readonly message: TeamMessage; readonly count: number } | null = null;
    for (const message of threads.get(row.channelId)?.get(row.threadTs) ?? []) {
      const said = tokensIn({ text: [message.text, ...message.fileNames].join(' '), tokens });
      const around = [channel.name, teamFaceOf({ person: message, words }).name].join(' ');
      [...said, ...tokensIn({ text: around, tokens })].forEach((token) => found.add(token));
      if (said.length > (best?.count ?? 0)) {
        best = { message, count: said.length };
      }
    }
    if (found.size * 2 < tokens.length) {
      return [];
    }
    if (best === null) {
      return [{ ...plainHitOf({ row, channel }), score: found.size }];
    }
    const { message } = best;
    return [
      {
        row,
        channel,
        person: message,
        text: message.text,
        fileNames: message.fileNames,
        score: found.size,
      },
    ];
  });
  return hits.sort((left, right) => {
    if (left.score !== right.score) {
      return right.score - left.score;
    }
    return left.row.lastTs > right.row.lastTs ? -1 : 1;
  });
};
