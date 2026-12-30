import { appScrollTo } from '@goodboy/ui';
import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type RefObject,
} from 'react';
import type { DockTurnState } from '../../../../shared/dock/dockTypes';

type Params = {
  readonly turns: ReadonlyArray<Pick<DockTurnState, 'id'>>;
  readonly sheet: string | null;
  readonly isShown: boolean;
};

type AsideScroll = {
  readonly viewportRef: RefObject<HTMLDivElement | null>;
  readonly formRef: RefObject<HTMLDivElement | null>;
  readonly isNewestInView: boolean;
  readonly onScroll: () => void;
  readonly onFormFocus: (event: FocusEvent<HTMLDivElement>) => void;
};

type ShowParams = {
  readonly viewport: HTMLElement;
  readonly part: Element | null;
};

const NEAR_END_PX = 48;
const FADE_PX = 32;
const NEWEST = '[data-aside-turn]:last-child';

const showFromItsTop = ({ viewport, part }: ShowParams): void => {
  const end = viewport.scrollHeight - viewport.clientHeight;
  const top =
    part === null
      ? end
      : part.getBoundingClientRect().top -
        viewport.getBoundingClientRect().top +
        viewport.scrollTop -
        FADE_PX;
  appScrollTo({ viewport, top: Math.max(0, Math.min(end, top)) });
};

const isPartInView = ({ viewport, part }: ShowParams): boolean => {
  if (part === null) {
    return true;
  }
  const box = part.getBoundingClientRect();
  const frame = viewport.getBoundingClientRect();
  return box.top <= frame.bottom && box.bottom >= frame.top;
};

export const useAsideScroll = ({ turns, sheet, isShown }: Params): AsideScroll => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLDivElement>(null);
  const isNearEnd = useRef(true);
  const shownId = useRef<string | null>(null);
  const [isNewestInView, setIsNewestInView] = useState(true);
  const last = turns.at(-1);

  const look = useCallback((): void => {
    const viewport = viewportRef.current;
    if (viewport !== null) {
      const part = viewport.querySelector(`${NEWEST} > :nth-child(2)`);
      setIsNewestInView(isPartInView({ viewport, part }));
    }
  }, []);
  const showFormEnd = useCallback((): void => {
    const viewport = viewportRef.current;
    if (viewport !== null) {
      appScrollTo({ viewport, top: viewport.scrollHeight });
      isNearEnd.current = true;
    }
  }, []);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (viewport === null || !isShown || sheet !== null) {
      return;
    }
    const lastId = last?.id ?? null;
    const isNew = lastId !== shownId.current;
    shownId.current = lastId;
    if (lastId === null || (!isNew && !isNearEnd.current)) {
      return;
    }
    showFromItsTop({ viewport, part: viewport.querySelector(NEWEST) });
  }, [last, isShown, sheet]);

  useLayoutEffect(() => {
    const form = formRef.current;
    if (form === null || !isShown || sheet === null) {
      return;
    }
    showFormEnd();
    const observer = new ResizeObserver(() => {
      if (isNearEnd.current) {
        showFormEnd();
      }
    });
    observer.observe(form);
    return () => observer.disconnect();
  }, [isShown, sheet, showFormEnd]);

  useLayoutEffect(look, [last, isShown, sheet, look]);

  const onScroll = useCallback((): void => {
    const viewport = viewportRef.current;
    if (viewport !== null) {
      isNearEnd.current =
        viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop < NEAR_END_PX;
    }
    look();
  }, [look]);

  const onFormFocus = useCallback(
    ({ currentTarget, relatedTarget }: FocusEvent<HTMLDivElement>): void => {
      if (!currentTarget.contains(relatedTarget) && !currentTarget.matches(':active')) {
        window.requestAnimationFrame(showFormEnd);
      }
    },
    [showFormEnd],
  );

  return { viewportRef, formRef, isNewestInView, onScroll, onFormFocus };
};
