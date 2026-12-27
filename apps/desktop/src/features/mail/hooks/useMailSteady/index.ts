import { useCallback, useLayoutEffect, useRef, type RefObject } from 'react';
import { useScrollAnchor } from '../../../../shared/hooks/useScrollAnchor';

type Params = {
  readonly contentRef: RefObject<HTMLElement | null>;
};

const ROW = '[data-mail-row]';
const SCROLLER = '[data-scroll-viewport]';

export const useMailSteady = ({ contentRef }: Params): void => {
  const viewportRef = useRef<HTMLElement | null>(null);
  const isAtTop = useCallback(() => (viewportRef.current?.scrollTop ?? 0) <= 0, []);

  useLayoutEffect(() => {
    viewportRef.current = contentRef.current?.closest<HTMLElement>(SCROLLER) ?? null;
  }, [contentRef]);

  useScrollAnchor({ viewportRef, rowSelector: ROW, shouldHold: isAtTop });
};
