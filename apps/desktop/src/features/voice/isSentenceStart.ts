type Params = {
  readonly before: string;
};

const OPENING_MARKS = /[ \t([{\u00ab\u201c\u2018"]+$/u;
const SENTENCE_START = /(?:^|[.!?:\u2026]|\n)$/u;

export const isSentenceStart = ({ before }: Params): boolean =>
  SENTENCE_START.test(before.replace(OPENING_MARKS, ''));
