type Params = {
  readonly text: string;
};

export type TextWord = {
  readonly text: string;
  readonly start: number;
  readonly end: number;
};

const TOKEN = /[^\s'\u2019]+/gu;
const EDGE_MARKS: ReadonlySet<string> = new Set(
  '.,;:!?\u2026"()[]{}\u00ab\u00bb\u201c\u201d\u2018*`',
);

const withoutEdgeMarks = ({ text }: Params): string => {
  let start = 0;
  let end = text.length;
  while (start < end && EDGE_MARKS.has(text.charAt(start))) {
    start += 1;
  }
  while (end > start && EDGE_MARKS.has(text.charAt(end - 1))) {
    end -= 1;
  }
  return text.slice(start, end);
};

export const textWordsOf = ({ text }: Params): ReadonlyArray<TextWord> =>
  [...text.matchAll(TOKEN)]
    .map((match) => ({
      text: withoutEdgeMarks({ text: match[0] }),
      start: match.index,
      end: match.index + match[0].length,
    }))
    .filter((word) => word.text !== '');
