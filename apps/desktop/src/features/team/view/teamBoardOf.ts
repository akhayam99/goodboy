import { teamAgeOf } from '../rows/teamAgeOf';
import { teamChannelsOf, type TeamChannelRows } from '../rows/teamChannelsOf';
import type { TeamRow } from '../rows/teamRowTypes';
import type { TeamChannel } from '../rows/teamSnapshot';
import { teamFaceOf } from './teamFaceOf';
import { teamSpotOf } from './teamSpotOf';
import type { TeamWords } from './teamWordsTypes';

type ChannelParams = {
  readonly channel: TeamChannel;
};

type Params = {
  readonly channels: ReadonlyArray<TeamChannel>;
  readonly rows: ReadonlyArray<TeamRow>;
  readonly words: TeamWords;
  readonly isFollowed: (params: ChannelParams) => boolean;
  readonly search: string;
  readonly now: number;
};

export type TeamBoard = {
  readonly forYou: ReadonlyArray<TeamRow>;
  readonly later: ReadonlyArray<TeamRow>;
  readonly talks: ReadonlyArray<TeamRow>;
  readonly busy: ReadonlyArray<TeamChannelRows>;
  readonly quiet: ReadonlyArray<TeamChannelRows>;
};

type RowParams = {
  readonly row: TeamRow;
};

type EntryParams = {
  readonly entry: TeamChannelRows;
};

const DAY_MS = 86_400_000;

export const teamBoardOf = ({
  channels,
  rows,
  words,
  isFollowed,
  search,
  now,
}: Params): TeamBoard => {
  const sought = search.trim().toLowerCase();
  const isFound = ({ row }: RowParams): boolean =>
    sought === '' ||
    [
      teamFaceOf({ person: row.person, words }).name,
      teamSpotOf({ channelId: row.channelId, words }).name,
      row.title,
      row.reasonText ?? '',
      ...row.titleFiles,
    ]
      .join('\n')
      .toLowerCase()
      .includes(sought);
  const found = sought === '' ? rows : rows.filter((row) => isFound({ row }));
  const isQuiet = ({ entry }: EntryParams): boolean =>
    sought === '' &&
    !entry.hasNew &&
    entry.forYouCount === 0 &&
    entry.channel.failure === null &&
    (entry.lastTs === null || teamAgeOf({ ts: entry.lastTs, now }) >= DAY_MS);
  const entries = teamChannelsOf({
    channels: channels.filter((channel) => isFollowed({ channel })),
    rows: found,
  }).filter((entry) => sought === '' || entry.rows.length > 0);
  return {
    forYou: found.filter((row) => row.place === 'forYou'),
    later: found.filter((row) => row.place === 'later'),
    talks: found.filter((row) => row.kind === 'direct' && row.place === 'channel'),
    busy: entries.filter((entry) => !isQuiet({ entry })),
    quiet: entries.filter((entry) => isQuiet({ entry })),
  };
};
