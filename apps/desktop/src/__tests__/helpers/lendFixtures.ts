import type { BrowserLendActFacts } from '../../store/slices/browser-lend/types';

export const READ_ONLY_FACTS: BrowserLendActFacts = {
  canAct: false,
  isActSupported: true,
  isCovered: false,
  lastAct: null,
  ask: null,
  isAtSignIn: false,
  isAway: false,
  place: null,
  isInsecure: false,
  isReady: true,
  generation: 1,
  askEnd: null,
  now: null,
};
