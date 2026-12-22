import type { LoopRow } from './loopReportOf';

type Params = {
  readonly rows: ReadonlyArray<LoopRow>;
};

type Tally = {
  cases: number;
  passed: number;
  wrong: number;
  core: number;
  corePassed: number;
  readonly roundMs: Array<number>;
};

type MedianParams = {
  readonly values: ReadonlyArray<number>;
};

type TallyParams = {
  readonly tallies: Map<string, Tally>;
  readonly id: string;
};

const NO_PROVIDER = 'none';

const medianOf = ({ values }: MedianParams): number =>
  [...values].sort((left, right) => left - right)[Math.floor(values.length / 2)] ?? 0;

const tallyOf = ({ tallies, id }: TallyParams): Tally => {
  const tally = tallies.get(id) ?? {
    cases: 0,
    passed: 0,
    wrong: 0,
    core: 0,
    corePassed: 0,
    roundMs: [],
  };
  tallies.set(id, tally);
  return tally;
};

const percentOf = (part: number, whole: number): string =>
  whole === 0 ? 'n/a' : `${((100 * part) / whole).toFixed(1)}%`;

export const providerRowsOf = ({ rows }: Params): ReadonlyArray<string> => {
  const tallies = new Map<string, Tally>();
  for (const row of rows) {
    const id = row.observed.providerIds[0] ?? NO_PROVIDER;
    const tally = tallyOf({ tallies, id });
    tally.cases += 1;
    tally.passed += row.grade.isPass ? 1 : 0;
    tally.wrong += row.grade.isWrongAction ? 1 : 0;
    if (row.evalCase.isCore === true) {
      tally.core += 1;
      tally.corePassed += row.grade.isPass ? 1 : 0;
    }
    for (const [index, ms] of row.observed.roundMs.entries()) {
      const answeredBy = row.observed.providerIds[index] ?? NO_PROVIDER;
      tallyOf({ tallies, id: answeredBy }).roundMs.push(ms);
    }
  }
  return [...tallies].map(
    ([id, tally]) =>
      `provider ${id}: cases ${tally.cases}, pass ${tally.passed} (${percentOf(tally.passed, tally.cases)}), wrong action ${tally.wrong}, core ${tally.corePassed} of ${tally.core}, rounds ${tally.roundMs.length}, median round ${medianOf({ values: tally.roundMs })} ms`,
  );
};
