import { useEffect, useState } from 'react';
import { createDockDragStore, DockDropGhost, dockStageZonesOf } from '@goodboy/ui';
import { STAGE_GUEST_SOURCE } from '../../../../MainRegion/stage/stageGuestSource';

export type StageGuestAt = 'between' | 'foot';

type Props = {
  readonly at: StageGuestAt;
};

const KEY = 'terminal';
const TITLE = 'Terminal';

export const StageGuestDragPreview = ({ at }: Props) => {
  const [store] = useState(createDockDragStore);
  useEffect(() => {
    const show = (): boolean => {
      const spots = STAGE_GUEST_SOURCE.spotsOf({ key: KEY });
      const zones = dockStageZonesOf({
        spots,
        layout: { columns: [], groups: {}, bottom: [] },
      });
      const spot = spots.find((candidate) =>
        at === 'between' ? candidate.isGutter : candidate.side === 'bottom',
      );
      const hovered = spot === undefined ? null : (zones[spots.indexOf(spot)] ?? null);
      if (hovered === null) {
        return false;
      }
      store.set({
        view: {
          key: KEY,
          title: TITLE,
          x: hovered.rect.x + hovered.rect.width / 2,
          y: hovered.rect.y + hovered.rect.height / 2,
          zones,
          panes: [],
          hoverId: hovered.id,
          names: {},
          ghost: hovered.slot === null ? null : { rect: hovered.slot, folds: [] },
          isSwap: false,
          isKeyboard: false,
          position: null,
          status: hovered.label,
        },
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
      store.set({ view: null });
    };
  }, [at, store]);
  return <DockDropGhost store={store} />;
};
