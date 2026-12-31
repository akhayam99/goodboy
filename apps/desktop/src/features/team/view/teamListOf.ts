import type { TeamRow } from '../rows/teamRowTypes';
import { heldOrderOf } from './heldOrderOf';
import { isTeamGroupByDay } from './isTeamGroupByDay';
import { teamGroupRowsOf } from './teamGroupRowsOf';
import type { TeamGroupKey } from './teamGroupTypes';
import { teamRowKeyOf } from './teamRowKeyOf';

type Params = {
  readonly rows: ReadonlyArray<TeamRow>;
  readonly group: TeamGroupKey;
  readonly openKey: string;
  readonly heldTs: ReadonlyMap<string, string>;
};

type RowParams = {
  readonly row: TeamRow;
};

export const teamListOf = ({ rows, group, openKey, heldTs }: Params): ReadonlyArray<TeamRow> => {
  const inGroup = teamGroupRowsOf({ rows, group });
  const left = rows.filter((row) => {
    const key = teamRowKeyOf(row);
    return key === openKey && heldTs.has(key) && !inGroup.includes(row);
  });
  const listed = [...inGroup, ...left];
  if (!isTeamGroupByDay({ group })) {
    const arrived =
      group === 'forYou' ? listed.filter((row) => !heldTs.has(teamRowKeyOf(row))) : [];
    return heldOrderOf({
      items: listed,
      held: [...arrived.map((row) => teamRowKeyOf(row)), ...heldTs.keys()],
      keyOf: ({ item }) => teamRowKeyOf(item),
    });
  }
  const placeOf = ({ row }: RowParams): string => heldTs.get(teamRowKeyOf(row)) ?? row.lastTs;
  return listed.sort((one, other) => {
    const first = placeOf({ row: one });
    const second = placeOf({ row: other });
    if (first === second) {
      return 0;
    }
    return first > second ? -1 : 1;
  });
};
