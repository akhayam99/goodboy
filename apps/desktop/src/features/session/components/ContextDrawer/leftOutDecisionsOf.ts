const NUMBERED = /^- D(\d+) /;

type Params = {
  readonly leftOut: ReadonlyArray<string>;
};

export const leftOutDecisionsOf = ({ leftOut }: Params): ReadonlySet<number> =>
  new Set(
    leftOut
      .map((line) => Number(NUMBERED.exec(line)?.[1] ?? Number.NaN))
      .filter((number) => !Number.isNaN(number)),
  );
