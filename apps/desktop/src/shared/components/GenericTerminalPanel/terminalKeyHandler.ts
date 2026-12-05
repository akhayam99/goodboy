import type { Terminal } from '@xterm/xterm';
import type { SearchAddon } from '@xterm/addon-search';
import type { MutableRefObject } from 'react';
import { getAppliedTheme } from '../../lib/theme';
import { isTerminalAppChord } from './isTerminalAppChord';
import { macEditSequenceOf } from './macEditSequenceOf';
import { terminalFindKey } from './terminalFindKey';
import { terminalFindOptions } from './terminalFindDecorations';

type Params = {
  readonly term: Terminal;
  readonly searchAddon: SearchAddon;
  readonly isReadOnly: boolean;
  readonly isFindOpenRef: MutableRefObject<boolean>;
  readonly findTermRef: MutableRefObject<string>;
  readonly onOpenFind: () => void;
};

export const terminalKeyHandler =
  ({ term, searchAddon, isReadOnly, isFindOpenRef, findTermRef, onOpenFind }: Params) =>
  (event: KeyboardEvent): boolean => {
    if (isTerminalAppChord({ event })) {
      return false;
    }
    const editSequence = isReadOnly ? null : macEditSequenceOf({ event });
    if (editSequence !== null) {
      event.preventDefault();
      term.input(editSequence, true);
      return false;
    }
    const key = terminalFindKey({ event, isOpen: isFindOpenRef.current });
    if (key === null) {
      return true;
    }
    event.preventDefault();
    event.stopPropagation();
    if (key === 'open') {
      onOpenFind();
      return false;
    }
    const findTerm = findTermRef.current;
    const options = terminalFindOptions({ theme: getAppliedTheme() });
    if (findTerm.length > 0 && key === 'next') {
      searchAddon.findNext(findTerm, options);
    }
    if (findTerm.length > 0 && key === 'previous') {
      searchAddon.findPrevious(findTerm, options);
    }
    return false;
  };
