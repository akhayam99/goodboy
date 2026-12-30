import type { TeamRow } from '../rows/teamRowTypes';
import { isTeamGroupByDay } from './isTeamGroupByDay';
import type { TeamGroupKey } from './teamGroupTypes';

type Params = {
  readonly row: Pick<TeamRow, 'reasonTs' | 'lastTs'>;
  readonly group: TeamGroupKey;
};

export const teamShownTsOf = ({ row, group }: Params): string =>
  isTeamGroupByDay({ group }) ? row.lastTs : (row.reasonTs ?? row.lastTs);
