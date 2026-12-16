import { useLayoutEffect, useRef } from 'react';
import { registerEscapeLayer } from '@goodboy/ui';
import { isTypingOutsideCard } from '../../isTypingOutsideCard';

type Params = {
  readonly onEscape: () => void;
  readonly isActive: boolean;
  readonly isBase: boolean;
};

const isSuspended = (): boolean => isTypingOutsideCard({ target: document.activeElement });

export const useCardEscape = ({ onEscape, isActive, isBase }: Params): void => {
  const handlerRef = useRef(onEscape);
  handlerRef.current = onEscape;

  useLayoutEffect(() => {
    if (!isActive) {
      return;
    }
    return registerEscapeLayer(() => handlerRef.current(), isBase, isSuspended);
  }, [isActive, isBase]);
};
