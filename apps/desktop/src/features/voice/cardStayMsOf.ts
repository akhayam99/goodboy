import type { CardView } from './cardViewOf';

const DONE_MS = 6_000;
const UNHEARD_MS = 4_000;
const MAX_ANSWER_MS = 20_000;
const WORDS_PER_SECOND = 3;

type Params = {
  readonly view: CardView;
};

type WordsParams = {
  readonly text: string;
};

const wordCountOf = ({ text }: WordsParams): number =>
  text.split(/\s+/).filter((word) => word !== '').length;

export const cardStayMsOf = ({ view }: Params): number | null => {
  if (view.kind === 'done') {
    return DONE_MS;
  }
  if (view.kind === 'unheard') {
    return UNHEARD_MS;
  }
  if (view.kind === 'answer') {
    const readMs = Math.ceil(wordCountOf({ text: view.markdown }) / WORDS_PER_SECOND) * 1_000;
    return Math.min(MAX_ANSWER_MS, Math.max(DONE_MS, readMs));
  }
  return null;
};
