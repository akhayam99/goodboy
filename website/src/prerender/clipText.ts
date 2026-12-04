const DESCRIPTION_MAX = 155;
const SENTENCE_END = /[.!?](?=\s|$)/g;
const SENTENCE_FLOOR = 70;
const ELLIPSIS = '...';

type Params = {
  readonly text: string;
};

export const clipText = ({ text }: Params) => {
  if (text.length <= DESCRIPTION_MAX) {
    return text;
  }
  const ends = [...text.matchAll(SENTENCE_END)]
    .map((match) => (match.index ?? 0) + 1)
    .filter((end) => end >= SENTENCE_FLOOR && end <= DESCRIPTION_MAX);
  if (ends.length > 0) {
    return text.slice(0, Math.max(...ends));
  }
  const cut = text.slice(0, DESCRIPTION_MAX - ELLIPSIS.length);
  return `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[,.;:]$/, '')}${ELLIPSIS}`;
};
