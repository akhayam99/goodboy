type Params = {
  readonly text: string;
};

type ScanParams = Params & {
  readonly close: string;
  readonly isOwnLine: boolean;
};

type PlaceParams = Params & {
  readonly at: number;
  readonly isOwnLine: boolean;
};

export type BriefSteps = Readonly<{
  before: string;
  steps: ReadonlyArray<string>;
  starts: ReadonlyArray<number>;
}>;

const STEPS_MIN = 2;
const CLOSES = ['. ', ') '];

const isMarkPlace = ({ text, at, isOwnLine }: PlaceParams): boolean => {
  if (at === 0) {
    return true;
  }
  if (!isOwnLine) {
    return text.charAt(at - 1) === ' ';
  }
  const line = text.slice(text.lastIndexOf('\n', at - 1) + 1, at);
  return line.trim() === '';
};

const startsOf = ({ text, close, isOwnLine }: ScanParams): ReadonlyArray<number> => {
  const starts: number[] = [];
  let from = 0;
  while (from < text.length) {
    const mark = `${starts.length + 1}${close}`;
    const at = text.indexOf(mark, from);
    if (at === -1) {
      return starts;
    }
    if (isMarkPlace({ text, at, isOwnLine })) {
      starts.push(at);
    }
    from = at + mark.length;
  }
  return starts;
};

export const briefStepsOf = ({ text }: Params): BriefSteps => {
  for (const isOwnLine of [true, false]) {
    for (const close of CLOSES) {
      const starts = startsOf({ text, close, isOwnLine });
      if (starts.length >= STEPS_MIN) {
        return {
          before: text.slice(0, starts[0]).trim(),
          steps: starts.map((start, index) =>
            text.slice(start + `${index + 1}${close}`.length, starts[index + 1]).trim(),
          ),
          starts,
        };
      }
    }
  }
  return { before: text.trim(), steps: [], starts: [] };
};
