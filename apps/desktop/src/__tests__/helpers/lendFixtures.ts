import type { BrowserLendActFacts } from '../../store/slices/browser-lend/types';

export const READ_ONLY_FACTS: BrowserLendActFacts = {
  canAct: false,
  isActSupported: true,
  lastAct: null,
  ask: null,
  isAtSignIn: false,
  askEnd: null,
};
