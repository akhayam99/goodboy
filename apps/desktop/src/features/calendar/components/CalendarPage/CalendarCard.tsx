import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import { CAL_CARD_PX, Popover } from '@goodboy/ui';
import { cardPlaceOf, type CardPlace } from '../../cardPlaceOf';

type Props = {
  readonly anchor: HTMLElement;
  readonly boundsRef: RefObject<HTMLElement | null>;
  readonly label: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
};

const OPENER = '[data-week-block],[data-week-all-day],[data-week-more]';

export const CalendarCard = ({ anchor, boundsRef, label, onClose, children }: Props) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<CardPlace | null>(null);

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
    const box = anchor.getBoundingClientRect();
    setPlace(
      cardPlaceOf({
        anchor: {
          left: box.left - frame.left,
          top: box.top - frame.top,
          width: box.width,
          height: box.height,
        },
        bounds: { width: frame.width, height: frame.height },
        cardHeight: card.scrollHeight,
      }),
    );
  }, [anchor, boundsRef, onClose]);

  useLayoutEffect(() => {
    measure();
  }, [measure, children]);

  useEffect(() => {
    const bounds = boundsRef.current;
    if (bounds === null) {
      return;
    }
    bounds.addEventListener('scroll', measure, true);
    return () => bounds.removeEventListener('scroll', measure, true);
  }, [boundsRef, measure]);

  useEffect(() => {
    cardRef.current?.focus({ preventScroll: true });
    return () => anchor.querySelector('button')?.focus({ preventScroll: true });
  }, [anchor]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    document.addEventListener(
      'keydown',
      (event) => {
        if (event.key === 'Escape') {
          event.stopPropagation();
          onClose();
        }
      },
      { capture: true, signal },
    );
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
