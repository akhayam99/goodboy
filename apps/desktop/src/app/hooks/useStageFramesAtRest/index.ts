import { useEffect, useRef, type RefObject } from 'react';
import { SPLIT_DRAG_ATTRIBUTE, type PaneLeafRect } from '@goodboy/ui';

type Params = {
  readonly rootRef: RefObject<HTMLElement | null>;
  readonly rects: ReadonlyArray<PaneLeafRect>;
};

const SIDES = { left: 'x', top: 'y', width: 'width', height: 'height' } as const;

export const useStageFramesAtRest = ({ rootRef, rects }: Params): void => {
  const latest = useRef(rects);
  latest.current = rects;
  useEffect(() => {
    const settle = (): void => {
      if (document.body.hasAttribute(SPLIT_DRAG_ATTRIBUTE)) {
        return;
      }
      rootRef.current
        ?.querySelectorAll<HTMLElement>('[data-pane-cell], [data-pane-guest]')
        .forEach((cell) => {
          const id = cell.dataset.paneCell ?? cell.dataset.paneGuest;
          const rect = latest.current.find((candidate) => candidate.id === id);
          if (rect === undefined) {
            return;
          }
          Object.entries(SIDES).forEach(([side, key]) => {
            cell.style.setProperty(side, `${rect[key]}px`);
          });
        });
    };
    const observer = new MutationObserver(settle);
    observer.observe(document.body, { attributes: true, attributeFilter: [SPLIT_DRAG_ATTRIBUTE] });
    return () => observer.disconnect();
  }, [rootRef]);
};
