import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import { CAL_CARD_PX, Popover, useEscapeLayer } from '@goodboy/ui';
import { cardPlaceOf, type CardPlace } from '../../../cardPlaceOf';
import { visibleRectOf } from '../../../visibleRectOf';

type Props = {
  readonly anchor: HTMLElement;
  readonly boundsRef: RefObject<HTMLElement | null>;
  readonly label: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
};

type SamePlaceParams = {
  readonly current: CardPlace | null;
  readonly next: CardPlace;
};

const OPENER = '[data-week-block],[data-week-all-day],[data-week-more]';

const isSameCardPlace = ({ current, next }: SamePlaceParams): boolean =>
  current !== null &&
  current.left === next.left &&
  current.top === next.top &&
  current.width === next.width &&
  current.maxHeight === next.maxHeight &&
  current.isPinned === next.isPinned;

export const CalendarCard = ({ anchor, boundsRef, label, onClose, children }: Props) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<CardPlace | null>(null);
  useEscapeLayer(onClose);

  const measure = useCallback(() => {
    const bounds = boundsRef.current;
    const card = cardRef.current;
    if (bounds === null || card === null) {
      return;
    }
    if (!anchor.isConnected) {
      onClose();
      return;
    }
    const frame = bounds.getBoundingClientRect();
    const visible = visibleRectOf({ element: bounds });
    const box = anchor.getBoundingClientRect();
    const viewport = viewportRef.current;
    const cardHeight =
      viewport === null
        ? card.scrollHeight
        : card.offsetHeight - viewport.clientHeight + viewport.scrollHeight;
    const next = cardPlaceOf({
      anchor: {
        left: box.left - frame.left,
        top: box.top - frame.top,
        width: box.width,
        height: box.height,
      },
      bounds: { width: visible.width, height: visible.height },
      origin: { left: visible.left - frame.left, top: visible.top - frame.top },
      cardHeight,
    });
    setPlace((current) => (isSameCardPlace({ current, next }) ? current : next));
  }, [anchor, boundsRef, onClose]);

  useLayoutEffect(() => {
    measure();
  }, [measure, children]);

  useEffect(() => {
    const bounds = boundsRef.current;
    const card = cardRef.current;
    if (bounds === null || card === null) {
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    let frame: number | null = null;
    const measureNextFrame = () => {
      if (frame !== null) {
        return;
      }
      frame = requestAnimationFrame(() => {
        frame = null;
        measure();
      });
    };
    const resize = new ResizeObserver(measure);
    resize.observe(card);
    resize.observe(bounds);
    window.addEventListener('resize', measure, { signal });
    window.addEventListener(
      'scroll',
      (event) => {
        const target = event.target;
        if (!(target instanceof Node) || card.contains(target)) {
          return;
        }
        if (!target.contains(bounds) && !bounds.contains(target)) {
          return;
        }
        measureNextFrame();
      },
      { capture: true, signal },
    );
    return () => {
      resize.disconnect();
      controller.abort();
      if (frame !== null) {
        cancelAnimationFrame(frame);
      }
    };
  }, [boundsRef, measure]);

  useEffect(() => {
    cardRef.current?.focus({ preventScroll: true });
    return () => anchor.querySelector('button')?.focus({ preventScroll: true });
  }, [anchor]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    document.addEventListener(
      'mousedown',
      (event) => {
        const target = event.target;
        if (!(target instanceof Element)) {
          return;
        }
        if (cardRef.current?.contains(target) === true || target.closest(OPENER) !== null) {
          return;
        }
        onClose();
      },
      { signal },
    );
    return () => controller.abort();
  }, [onClose]);

  return (
    <Popover
      role="dialog"
      ariaLabel={label}
      tabIndex={-1}
      innerRef={cardRef}
      viewportRef={viewportRef}
      className={place === null ? 'invisible absolute z-30' : 'absolute z-30'}
      style={
        place === null
          ? { left: 0, top: 0, width: CAL_CARD_PX }
          : { left: place.left, top: place.top, width: place.width, maxHeight: place.maxHeight }
      }
    >
      {children}
    </Popover>
  );
};
