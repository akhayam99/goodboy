import type { NoteWords } from './noteWords';

type Params = {
  readonly words: NoteWords;
};

export const noteFullOf = ({ words }: Params): string =>
  words.body === '' ? words.text : `${words.text}\n${words.body}`;
