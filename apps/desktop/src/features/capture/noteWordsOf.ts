import type { NoteWords } from './noteWords';

type Params = {
  readonly full: string;
};

const BLANK_LINES_AHEAD = /^(?:[^\S\n]*\n)+/;

export const noteWordsOf = ({ full }: Params): NoteWords => {
  const kept = full.replaceAll('\r\n', '\n').replace(BLANK_LINES_AHEAD, '');
  const end = kept.indexOf('\n');
  return end === -1
    ? { text: kept.trim(), body: '' }
    : { text: kept.slice(0, end).trim(), body: kept.slice(end + 1).trimEnd() };
};
