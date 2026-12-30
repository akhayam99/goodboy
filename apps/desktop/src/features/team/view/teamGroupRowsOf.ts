import type { TeamRow } from '../rows/teamRowTypes';
import type { TeamGroupKey } from './teamGroupTypes';

type Params = {
  readonly rows: ReadonlyArray<TeamRow>;
  readonly group: TeamGroupKey;
};

const CHANNEL = 'channel:';

export const teamGroupRowsOf = ({ rows, group }: Params): ReadonlyArray<TeamRow> => {
  if (group === 'forYou' || group === 'later') {
    return rows.filter((row) => row.place === group);
  }
  if (group === 'talks') {
    return rows.filter((row) => row.kind === 'direct' && row.place === 'channel');
  }
  const channelId = group.slice(CHANNEL.length);
  return rows
    .filter((row) => row.channelId === channelId)
    .sort((left, right) => (left.lastTs > right.lastTs ? -1 : 1));
};
