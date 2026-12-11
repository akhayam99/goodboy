import { useEffect } from 'react';
import { paneDragStore, paneDragViewOf, paneDropRegistry } from '@goodboy/ui';

export type StageDragAt = 'edge' | 'middle' | 'slot';

type Props = {
  readonly at: StageDragAt;
  readonly draggedId: string;
};

const TITLE = 'Per-tenant limits on the public API';

export const StageDragPreview = ({ at, draggedId }: Props) => {
  useEffect(() => {
    const show = (): boolean => {
      const target = paneDropRegistry.current();
      const cells = target?.cells() ?? [];
      const last = cells.at(-1);
      if (target === null || last === undefined) {
        return false;
      }
      const spot = paneDragViewOf({
        id: draggedId,
        title: TITLE,
        x: 0,
        y: 0,
        cells,
        spots: null,
        target,
        isDropping: false,
      }).spots.find((candidate) => candidate.anchorId === last.id && candidate.side === 'left');
      const x =
        at === 'middle'
          ? last.rect.x + last.rect.width / 2
          : at === 'slot' && spot !== undefined
            ? spot.rect.x + spot.rect.width / 2
            : last.rect.x + last.rect.width - 24;
      const y =
        at === 'slot' && spot !== undefined
          ? spot.rect.y + spot.rect.height / 2
          : last.rect.y + last.rect.height / 2;
      paneDragStore.set({
        view: paneDragViewOf({
          id: draggedId,
          title: TITLE,
          x,
          y,
          cells,
          spots: null,
          target,
          isDropping: false,
        }),
      });
      return true;
    };
    const timer = window.setInterval(() => {
      if (show()) {
        window.clearInterval(timer);
      }
    }, 50);
    return () => {
      window.clearInterval(timer);
      paneDragStore.set({ view: null });
    };
  }, [at, draggedId]);
  return null;
};
