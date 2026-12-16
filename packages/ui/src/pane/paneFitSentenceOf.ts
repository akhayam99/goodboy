import type { PaneFit } from './paneFitOf';

type Params = {
  readonly fit: Exclude<PaneFit, 'fits'>;
  readonly isTerminalOpen: boolean;
  readonly isSidebarShown: boolean;
};

type NarrowParams = Pick<Params, 'isTerminalOpen' | 'isSidebarShown'>;

const SENTENCES = {
  full: 'Four sessions fit on a screen. Close one to make room.',
  guestsFull: 'Two tools fit beside the sessions. Close one to make room.',
  rowFull: 'Three sessions fit in a row. Drop above or below instead.',
  columnFull: 'Two sessions fit in a column. Drop on a side instead.',
  short: 'This column is too short for another session. Drop on a side instead.',
} as const satisfies Partial<Record<Exclude<PaneFit, 'fits'>, string>>;

const narrowSentenceOf = ({ isTerminalOpen, isSidebarShown }: NarrowParams): string => {
  if (isSidebarShown && isTerminalOpen) {
    return 'Hide the sidebar or close the Terminal to make room.';
  }
  if (isSidebarShown) {
    return 'Hide the sidebar to make room.';
  }
  if (isTerminalOpen) {
    return 'Close the Terminal to make room.';
  }
  return 'This window is too narrow for another session. Drop above or below instead.';
};

export const paneFitSentenceOf = ({ fit, isTerminalOpen, isSidebarShown }: Params): string =>
  fit === 'narrow' ? narrowSentenceOf({ isTerminalOpen, isSidebarShown }) : SENTENCES[fit];
