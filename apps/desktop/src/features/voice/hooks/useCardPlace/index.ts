import { useEffect, useState } from 'react';
import { useAppStore } from '../../../../store';
import { cardFrameOf } from '../../cardFrameOf';
import { cardPlaceOf, type CardPlace } from '../../cardPlaceOf';

const STAGE_SELECTOR = '[data-main-stage]';

type SameParams = {
  readonly one: CardPlace | null;
  readonly two: CardPlace | null;
};

const isSameCardPlace = ({ one, two }: SameParams): boolean =>
  one === two ||
  (one !== null && two !== null && one.right === two.right && one.bottom === two.bottom);

export const useCardPlace = (): CardPlace | null => {
  const isMaximized = useAppStore((state) => state.maximizedDock != null);
  const [place, setPlace] = useState<CardPlace | null>(() =>
    cardPlaceOf({ ...cardFrameOf(), isMaximized }),
  );
  useEffect(() => {
    const measure = (): void => {
      const next = cardPlaceOf({ ...cardFrameOf(), isMaximized });
      setPlace((current) => (isSameCardPlace({ one: current, two: next }) ? current : next));
    };
    measure();
    const stage = document.querySelector(STAGE_SELECTOR);
    const observer = stage === null ? null : new ResizeObserver(measure);
    if (stage !== null) {
      observer?.observe(stage);
    }
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [isMaximized]);
  return place;
};
