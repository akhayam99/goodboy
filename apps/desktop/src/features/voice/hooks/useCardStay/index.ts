import { useEffect, useRef } from 'react';
import { useAppStore } from '../../../../store';
import { cardKeyOf } from '../../cardKeyOf';
import { cardStayMsOf } from '../../cardStayMsOf';
import type { CardView } from '../../cardViewOf';
import { endCardStay } from '../../endCardStay';

type Params = {
  readonly view: CardView;
  readonly isPaused: boolean;
};

export const useCardStay = ({ view, isPaused }: Params): void => {
  const viewRef = useRef(view);
  viewRef.current = view;
  const key = cardKeyOf({ view });
  const ms = cardStayMsOf({ view });
  useEffect(() => {
    if (ms === null || isPaused) {
      return undefined;
    }
    const timer = window.setTimeout(
      () => endCardStay({ getState: useAppStore.getState, view: viewRef.current }),
      ms,
    );
    return () => window.clearTimeout(timer);
  }, [key, ms, isPaused]);
};
