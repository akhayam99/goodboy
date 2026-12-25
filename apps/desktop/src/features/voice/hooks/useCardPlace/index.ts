import { useEffect, useState } from 'react';
import { useAppStore } from '../../../../store';
import { selectDockDrawer } from '../../../../store/slices/drawer/selectDockDrawer';
import { cardFrameOf } from '../../cardFrameOf';
import { CARD_FRAME_SELECTORS } from '../../cardFrameSelectors';
import { cardPlaceOf, type CardPlace } from '../../cardPlaceOf';

type SameParams = {
  readonly one: CardPlace | null;
  readonly two: CardPlace | null;
};

const isSameCardPlace = ({ one, two }: SameParams): boolean =>
  one === two ||
  (one !== null && two !== null && one.right === two.right && one.bottom === two.bottom);

export const useCardPlace = (): CardPlace | null => {
  const isMaximized = useAppStore((state) => state.maximizedDock != null);
  const studio = useAppStore((state) => state.appStudio);
  const hasDock = useAppStore((state) => selectDockDrawer({ state }) !== null);
  const [place, setPlace] = useState<CardPlace | null>(() =>
    cardPlaceOf({ ...cardFrameOf(), isMaximized }),
  );
  useEffect(() => {
    const measure = (): void => {
      const next = cardPlaceOf({ ...cardFrameOf(), isMaximized });
      setPlace((current) => (isSameCardPlace({ one: current, two: next }) ? current : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    for (const element of document.querySelectorAll(
      `${CARD_FRAME_SELECTORS.column}, ${CARD_FRAME_SELECTORS.dock}`,
    )) {
      observer.observe(element);
    }
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [isMaximized, studio, hasDock]);
  return place;
};
