import { useCallback, useState, type FocusEvent, type RefObject } from 'react';
import { useShortcut } from '../../../../shared/keyboard/useShortcut';

type Params = {
  readonly rootRef: RefObject<HTMLElement | null>;
};

type VerbParams = {
  readonly verb: 'apply' | 'fix' | 'reply' | 'undo';
};

export type ThreadKeys = {
  readonly onFocus: () => void;
  readonly onBlur: (event: FocusEvent<HTMLElement>) => void;
};

export const useThreadKeys = ({ rootRef }: Params): ThreadKeys => {
  const [isFocused, setIsFocused] = useState(false);
  const press = ({ verb }: VerbParams): boolean => {
    const host = rootRef.current?.querySelector<HTMLElement>(`[data-thread-verb="${verb}"]`);
    const button =
      host instanceof HTMLButtonElement ? host : (host?.querySelector('button') ?? null);
    if (button === null || button.disabled) {
      return false;
    }
    button.click();
    return true;
  };
  const options = { canDecline: true };
  useShortcut('review.accept', () => press({ verb: 'apply' }), isFocused, options);
  useShortcut('review.fix', () => press({ verb: 'fix' }), isFocused, options);
  useShortcut('review.reply', () => press({ verb: 'reply' }), isFocused, options);
  useShortcut('review.undo', () => press({ verb: 'undo' }), isFocused, options);
  const onFocus = useCallback(() => setIsFocused(true), []);
  const onBlur = useCallback((event: FocusEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      setIsFocused(false);
    }
  }, []);
  return { onFocus, onBlur };
};
