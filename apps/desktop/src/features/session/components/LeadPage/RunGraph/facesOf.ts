import { rowConditionOf, type RowCondition } from '../../../work/rowConditionOf';

type Face = Parameters<typeof rowConditionOf>[0]['row'];

type Params<Row extends Face> = {
  readonly rows: ReadonlyArray<Row>;
};

const MOST_FACES = 3;

const RANK = {
  needsYou: 0,
  notOk: 1,
  running: 2,
  waiting: 3,
  stopped: 4,
  skipped: 5,
  done: 6,
} as const satisfies Readonly<Record<RowCondition, number>>;

export const facesOf = <Row extends Face>({ rows }: Params<Row>): ReadonlyArray<Row> => {
  if (rows.length <= MOST_FACES) {
    return rows;
  }
  return [...rows]
    .sort(
      (left, right) => RANK[rowConditionOf({ row: left })] - RANK[rowConditionOf({ row: right })],
    )
    .slice(0, MOST_FACES);
};
