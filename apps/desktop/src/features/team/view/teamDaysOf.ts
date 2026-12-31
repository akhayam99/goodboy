import { dayLabelOf } from '../../../shared/utils/time/dayLabelOf';
import type { TeamRow } from '../rows/teamRowTypes';
import { isTeamGroupByDay } from './isTeamGroupByDay';
import type { TeamGroupKey } from './teamGroupTypes';
import { teamRowKeyOf } from './teamRowKeyOf';

type Params = {
  readonly rows: ReadonlyArray<TeamRow>;
  readonly group: TeamGroupKey;
  readonly heldTs: ReadonlyMap<string, string>;
  readonly now: number;
};

export type TeamDay = {
  readonly heading: string | null;
  readonly rows: ReadonlyArray<TeamRow>;
};

export const teamDaysOf = ({ rows, group, heldTs, now }: Params): ReadonlyArray<TeamDay> => {
  if (!isTeamGroupByDay({ group })) {
    return [{ heading: null, rows }];
  }
  const byDay = new Map<string, TeamRow[]>();
  rows.forEach((row) => {
    const ts = heldTs.get(teamRowKeyOf(row)) ?? row.lastTs;
    const heading = dayLabelOf({ at: Number(ts) * 1000, now });
    const known = byDay.get(heading);
    if (known === undefined) {
      byDay.set(heading, [row]);
      return;
    }
    known.push(row);
  });
  return [...byDay].map(([heading, inDay]) => ({ heading, rows: inDay }));
};
