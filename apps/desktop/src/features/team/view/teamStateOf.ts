import type { TeamRow } from '../rows/teamRowTypes';
import { teamUntilOf } from './teamUntilOf';
import { TEAM_WHY_WORDS } from './TEAM_WHY_WORDS';

type Params = {
  readonly row: Pick<TeamRow, 'why' | 'until'>;
  readonly now: number;
};

export type TeamState = {
  readonly kind: 'waiting' | 'later';
  readonly word: string;
};

export const teamStateOf = ({ row: { why, until }, now }: Params): TeamState | null => {
  if (why !== null) {
    return { kind: 'waiting', word: TEAM_WHY_WORDS[why] };
  }
  return until === null ? null : { kind: 'later', word: teamUntilOf({ until, now }) };
};
