type TextParams = {
  readonly text: string;
};

type Params = {
  readonly goal: string;
  readonly said: ReadonlyArray<string>;
};

const STEM_LENGTH = 4;

const REPEATED_SHARE = 0.75;

const stemsOf = ({ text }: TextParams): ReadonlyArray<string> =>
  text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length >= STEM_LENGTH)
    .map((word) => word.slice(0, STEM_LENGTH));

export const isGoalRepeated = ({ goal, said }: Params): boolean => {
  const wanted = [...new Set(stemsOf({ text: goal }))];
  if (wanted.length === 0) {
    return false;
  }
  const known = new Set(said.flatMap((text) => stemsOf({ text })));
  return wanted.filter((stem) => known.has(stem)).length / wanted.length >= REPEATED_SHARE;
};
