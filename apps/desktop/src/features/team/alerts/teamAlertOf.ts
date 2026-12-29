import type { NotificationAction } from '@goodboy/db';
import type { TeamPerson } from '@goodboy/types';
import type { TeamRow, TeamWhy } from '../rows/teamRowTypes';
import type { TeamChannel } from '../rows/teamSnapshot';
import { teamAlertKeyOf } from './teamAlertKeyOf';

type Params = {
  readonly row: TeamRow;
  readonly person: TeamPerson;
  readonly channel: Pick<TeamChannel, 'kind' | 'name'>;
};

export type TeamAlert = {
  readonly did: string;
  readonly body: string;
  readonly coalesceKey: string;
  readonly action: Extract<NotificationAction, { kind: 'open-team-thread' }>;
};

const DID = {
  named: 'named you',
  group: 'named your group',
  direct: 'wrote to you',
} as const satisfies Partial<Record<TeamWhy, string>>;

const alertPlaceOf = ({ channel: { kind, name } }: Pick<Params, 'channel'>): string => {
  if (kind === 'direct') {
    return 'Direct message';
  }
  return kind === 'group' ? 'Group message' : `#${name}`;
};

export const teamAlertOf = ({ row, person, channel }: Params): TeamAlert | null => {
  const { workspaceId, channelId, threadTs, why, reasonTs } = row;
  const isCall = why === 'named' || why === 'group' || why === 'direct';
  if (!isCall || row.place !== 'forYou' || reasonTs === null) {
    return null;
  }
  return {
    did: DID[why],
    body: alertPlaceOf({ channel }),
    coalesceKey: teamAlertKeyOf({ workspaceId, person, channelId, threadTs }),
    action: { kind: 'open-team-thread', workspaceId, channelId, threadTs, reasonTs },
  };
};
