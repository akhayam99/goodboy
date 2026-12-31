import type { TeamRow } from '../rows/teamRowTypes';

export type TeamGroupKey = 'forYou' | 'later' | 'talks' | `channel:${string}`;

type OpenParams = {
  readonly row: Pick<TeamRow, 'channelId' | 'threadTs'>;
  readonly group: TeamGroupKey;
  readonly isReplying?: boolean;
  readonly isAsking?: boolean;
  readonly isLooking?: boolean;
};

export type TeamOpen = (params: OpenParams) => void;
