import { newestTsOf } from './newestTsOf';
import type { TeamRow } from './teamRowTypes';
import type { TeamChannel } from './teamSnapshot';

export type TeamChannelRows = {
  readonly channel: TeamChannel;
  readonly rows: ReadonlyArray<TeamRow>;
  readonly forYouCount: number;
  readonly laterCount: number;
  readonly lastTs: string | null;
  readonly hasNew: boolean;
  readonly isRobotsOnly: boolean;
};

type Params = {
  readonly channels: ReadonlyArray<TeamChannel>;
  readonly rows: ReadonlyArray<TeamRow>;
};

type GroupParams = {
  readonly channel: TeamChannel;
  readonly rows: ReadonlyArray<TeamRow>;
};

type OrderParams = {
  readonly entry: TeamChannelRows;
};

const NO_ROWS: ReadonlyArray<TeamRow> = [];

const channelRowsOf = ({ channel, rows }: GroupParams): TeamChannelRows => {
  const drawn = rows.filter((row) => row.place === 'channel');
  return {
    channel,
    rows: drawn,
    forYouCount: rows.filter((row) => row.place === 'forYou').length,
    laterCount: rows.filter((row) => row.place === 'later').length,
    lastTs: newestTsOf({ times: rows.map((row) => row.lastTs) }),
    hasNew: drawn.some((row) => row.isNew),
    isRobotsOnly: rows.length > 0 && !rows.some((row) => row.hasPeople),
  };
};

const channelStepOf = ({ entry }: OrderParams): number => {
  if (entry.isRobotsOnly) {
    return 2;
  }
  return entry.hasNew ? 0 : 1;
};

export const teamChannelsOf = ({ channels, rows }: Params): ReadonlyArray<TeamChannelRows> => {
  const byChannel = new Map<string, TeamRow[]>();
  rows.forEach((row) => {
    const known = byChannel.get(row.channelId);
    if (known === undefined) {
      byChannel.set(row.channelId, [row]);
      return;
    }
    known.push(row);
  });
  return channels
    .map((channel) => channelRowsOf({ channel, rows: byChannel.get(channel.channelId) ?? NO_ROWS }))
    .sort((left, right) => {
      const steps = channelStepOf({ entry: left }) - channelStepOf({ entry: right });
      if (steps !== 0) {
        return steps;
      }
      const leftTs = left.lastTs ?? '';
      const rightTs = right.lastTs ?? '';
      if (leftTs !== rightTs) {
        return leftTs > rightTs ? -1 : 1;
      }
      return left.channel.name.localeCompare(right.channel.name, 'en');
    });
};
