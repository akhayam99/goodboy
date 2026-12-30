type Params = {
  readonly text: string;
};

export type BriefSteps = Readonly<{
  before: string;
  steps: ReadonlyArray<string>;
  starts: ReadonlyArray<number>;
}>;

const STEPS_MIN = 2;
const PLACES = [/^[ \t]*(\d+)[.)](?= )/gm, /(?:^| )(\d+)[.)](?= )/g];

export const briefStepsOf = ({ text }: Params): BriefSteps => {
  for (const place of PLACES) {
    let count = 0;
    const marks = [...text.matchAll(place)].filter((mark) => {
      const isNext = Number(mark[1]) === count + 1;
      count += isNext ? 1 : 0;
      return isNext;
    });
    if (count >= STEPS_MIN) {
      const starts = marks.map((mark) => mark.index);
      return {
        before: text.slice(0, starts[0]).trim(),
        steps: marks.map((mark, index) =>
          text.slice(mark.index + mark[0].length, starts[index + 1]).trim(),
        ),
        starts,
      };
    }
  }
  return { before: text.trim(), steps: [], starts: [] };
};
