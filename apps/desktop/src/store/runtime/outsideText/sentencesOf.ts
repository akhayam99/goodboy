type Params = {
  readonly text: string;
};

const LINE_END = /\r\n|\r|\n/;
const SENTENCE_END = /(?<=[.!?;])\s/;

export const sentencesOf = ({ text }: Params): ReadonlyArray<string> =>
  text.split(LINE_END).flatMap((line) => line.split(SENTENCE_END));
