import type { PaneFit } from './paneFitOf';

type Params = {
  readonly fit: Exclude<PaneFit, 'fits'>;
};

const SENTENCES = {
  full: 'Four sessions fit on a screen. Close one to make room.',
  guestsFull: 'Two tools fit beside the sessions. Close one to make room.',
  rowFull: 'Three sessions fit in a row. Drop above or below instead.',
  columnFull: 'Two sessions fit in a column. Drop on a side instead.',
  narrow: 'Hide the sidebar or close the Terminal to make room',
  short: 'This column is too short for another session. Drop on a side instead.',
} as const satisfies Record<Exclude<PaneFit, 'fits'>, string>;

export const paneFitSentenceOf = ({ fit }: Params): string => SENTENCES[fit];
