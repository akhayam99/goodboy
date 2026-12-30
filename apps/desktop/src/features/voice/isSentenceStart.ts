type Params = {
  readonly before: string;
};

const OPENING_MARKS: ReadonlySet<string> = new Set(' \t([{\u00ab\u201c\u2018"');
const SENTENCE_ENDS: ReadonlySet<string> = new Set('.!?:\u2026\n');

export const isSentenceStart = ({ before }: Params): boolean => {
  let end = before.length;
  while (end > 0 && OPENING_MARKS.has(before.charAt(end - 1))) {
    end -= 1;
  }
  return end === 0 || SENTENCE_ENDS.has(before.charAt(end - 1));
};
