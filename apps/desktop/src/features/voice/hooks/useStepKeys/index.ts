import { useCallback, useSyncExternalStore } from 'react';
import { isTypingTarget } from '../../../../shared/keyboard/isTypingTarget';
import { useAppStore } from '../../../../store';
import { isTypingOutsideCard } from '../../isTypingOutsideCard';

type FocusParams = {
  readonly notify: () => void;
};

const watchFocus = ({ notify }: FocusParams): (() => void) => {
  document.addEventListener('focusin', notify);
  document.addEventListener('focusout', notify);
  return () => {
    document.removeEventListener('focusin', notify);
    document.removeEventListener('focusout', notify);
  };
};

type Place = 'page' | 'box' | 'field';

const focusPlaceOf = (): Place => {
  if (isTypingOutsideCard({ target: document.activeElement })) {
    return 'field';
  }
  return isTypingTarget(document.activeElement) ? 'box' : 'page';
};

export const useStepKeys = (): boolean => {
  const subscribe = useCallback((notify: () => void) => watchFocus({ notify }), []);
  const place = useSyncExternalStore(subscribe, focusPlaceOf);
  const isBoxEmpty = useAppStore((state) => state.voiceDraft === '');
  return place === 'page' || (place === 'box' && isBoxEmpty);
};
