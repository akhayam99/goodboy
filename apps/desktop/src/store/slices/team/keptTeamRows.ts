import type { TeamRow } from '../../../features/team/rows/teamRowTypes';

type Params = {
  readonly previous: ReadonlyArray<TeamRow>;
  readonly next: ReadonlyArray<TeamRow>;
};

type RowParams = {
  readonly row: TeamRow;
};

type PairParams = {
  readonly left: TeamRow;
  readonly right: TeamRow;
};

const ROW_FACTS = [
  'workspaceId',
  'kind',
  'place',
  'why',
  'reasonTs',
  'reasonText',
  'until',
  'title',
  'repliesCount',
  'lastTs',
  'readUpToTs',
  'ownTs',
  'isNew',
  'hasPeople',
  'hasGroupCall',
] as const satisfies ReadonlyArray<keyof TeamRow>;

const PERSON_FACTS = ['userId', 'robotName', 'isRobot'] as const satisfies ReadonlyArray<
  keyof TeamRow['person']
>;

const keyOf = ({ row }: RowParams): string => `${row.channelId}:${row.threadTs}`;

const isSameRow = ({ left, right }: PairParams): boolean =>
  ROW_FACTS.every((fact) => left[fact] === right[fact]) &&
  PERSON_FACTS.every((fact) => left.person[fact] === right.person[fact]) &&
  left.titleFiles.length === right.titleFiles.length &&
  left.titleFiles.every((name, index) => name === right.titleFiles[index]);

export const keptTeamRows = ({ previous, next }: Params): ReadonlyArray<TeamRow> => {
  const known = new Map(previous.map((row) => [keyOf({ row }), row]));
  const rows = next.map((row) => {
    const before = known.get(keyOf({ row }));
    return before !== undefined && isSameRow({ left: before, right: row }) ? before : row;
  });
  const isUnmoved =
    rows.length === previous.length && rows.every((row, index) => row === previous[index]);
  return isUnmoved ? previous : rows;
};
