import { useAppStore } from '../../store';
import { isTypingOutsideCard } from './isTypingOutsideCard';
import { planHereOf } from './planHereOf';

export const isWaitingCardFirst = (): boolean =>
  planHereOf({ state: useAppStore.getState() })?.status === 'needs' &&
  !isTypingOutsideCard({ target: document.activeElement });
