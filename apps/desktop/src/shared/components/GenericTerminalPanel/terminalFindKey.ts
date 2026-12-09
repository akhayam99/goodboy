import { eventMatches } from '../../keyboard/dispatcher';
import { findStepKey } from '../../keyboard/findStepKey';
import { SHORTCUTS } from '../../keyboard/registry';

export type TerminalFindKey = 'open' | 'next' | 'previous' | null;

type Params = {
  readonly event: KeyboardEvent;
  readonly isOpen: boolean;
};

export const terminalFindKey = ({ event, isOpen }: Params): TerminalFindKey => {
  if (event.type !== 'keydown') {
    return null;
  }
  if (eventMatches({ event, entry: SHORTCUTS['find.view'] })) {
    return 'open';
  }
  if (!isOpen) {
    return null;
  }
  return findStepKey({ event });
};
