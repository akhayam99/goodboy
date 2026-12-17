import { terminalSplitCommandOf } from './terminalSplitCommandOf';

export const TERMINAL_SPLIT_RIGHT = terminalSplitCommandOf({
  id: 'terminalTab.splitRight',
  side: 'right',
  phrases: {
    it: ['dividi la shell a destra', 'apri una shell a destra'],
    en: ['split shell right', 'split this shell to the right'],
    es: ['divide la shell a la derecha'],
    fr: ['divise le shell à droite'],
    de: ['teile die Shell nach rechts'],
  },
});
