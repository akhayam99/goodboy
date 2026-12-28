import type { CardView } from './cardViewOf';
import { DOWNLOADING_LINE } from './downloadingLine';

const DONE_MS = 6_000;
const UNHEARD_MS = 4_000;
const MAX_ANSWER_MS = 20_000;
const WORDS_PER_SECOND = 3;

type Params = {
  readonly view: CardView;
  readonly note?: string;
};

type WordsParams = {
  readonly text: string;
};

const wordCountOf = ({ text }: WordsParams): number =>
  text.split(/\s+/).filter((word) => word !== '').length;

const readMsOf = ({ text }: WordsParams): number => {
  const readMs = Math.ceil(wordCountOf({ text }) / WORDS_PER_SECOND) * 1_000;
  return Math.min(MAX_ANSWER_MS, Math.max(DONE_MS, readMs));
};

export const cardStayMsOf = ({ view, note = '' }: Params): number | null => {
  const noteMs = note === '' ? 0 : readMsOf({ text: note });
  if (view.kind === 'done') {
    return DONE_MS + noteMs;
  }
  if (view.kind === 'unheard') {
    return UNHEARD_MS + noteMs;
  }
  if (view.kind === 'answer') {
    return readMsOf({ text: view.markdown }) + noteMs;
  }
  if (view.kind === 'notice' && view.action === null && view.line !== DOWNLOADING_LINE) {
    return readMsOf({ text: view.line });
  }
  return null;
};
