import type { NoteWords } from './noteWords';

type Params = {
  readonly words: Pick<NoteWords, 'text'>;
};

export const noteTitleOf = ({ words }: Params): string => {
  const end = words.text.indexOf('\n');
  return end === -1 ? words.text : words.text.slice(0, end).trimEnd();
};
