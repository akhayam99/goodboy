import type { NoteWords } from './noteWords';

type Params = {
  readonly a: NoteWords;
  readonly b: NoteWords;
};

export const isSameWords = ({ a, b }: Params): boolean => a.text === b.text && a.body === b.body;
