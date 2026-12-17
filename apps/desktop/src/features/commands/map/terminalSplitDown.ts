import { terminalSplitCommandOf } from './terminalSplitCommandOf';

export const TERMINAL_SPLIT_DOWN = terminalSplitCommandOf({
  id: 'terminalTab.splitDown',
  side: 'down',
  phrases: {
    it: ['dividi la shell in basso', 'apri una shell sotto'],
    en: ['split shell down', 'split this shell downwards'],
    es: ['divide la shell hacia abajo'],
    fr: ['divise le shell vers le bas'],
    de: ['teile die Shell nach unten'],
  },
});
