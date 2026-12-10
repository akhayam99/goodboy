import { useEffect } from 'react';
import { paneDragStore, paneZoneAt } from '@goodboy/ui';
import { stageCellBoxesOf } from '../../../../MainRegion/stage/stageCellBoxesOf';
import { stageJudgementOf } from '../../../../MainRegion/stage/stageJudgementOf';
import { SESSION } from '../../activityRunSeed';
import { useAppStore } from '../../../../../../store';
import { selectStageTree } from '../../../../../../shared/navigation/selectStageTree';

type Props = {
  readonly isCenter: boolean;
};

const DRAGGED_ID = 'mock-run-sibling-rate-limit';

export const StageDragPreview = ({ isCenter }: Props) => {
  useEffect(() => {
    const show = (): boolean => {
      const root = document.querySelector<HTMLElement>('[data-main-stage]');
      if (root === null) {
        return false;
      }
      const box = root.getBoundingClientRect();
      const cells = stageCellBoxesOf({ root, soloId: SESSION.id });
      const last = cells.at(-1);
      if (last === undefined) {
        return false;
      }
      const x = isCenter ? last.rect.x + last.rect.width / 2 : last.rect.x + last.rect.width - 24;
      const y = last.rect.y + last.rect.height / 2;
      const zone = paneZoneAt({ cells, x, y });
      const state = useAppStore.getState();
      const judged =
        zone === null
          ? null
          : stageJudgementOf({
              tree: selectStageTree({ state }),
              anchorId: state.currentSessionId,
              draggedId: DRAGGED_ID,
              isDraggedKnown: true,
              zone,
              width: box.width,
              height: box.height,
            });
      paneDragStore.set({
        view: {
          id: DRAGGED_ID,
          title: 'Per-tenant limits on the public API',
          x,
          y,
          stage: { x: box.x, y: box.y, width: box.width, height: box.height },
          zone,
          label: judged?.isAllowed === true ? judged.label : null,
          sentence: judged?.isAllowed === false ? judged.sentence : null,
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
      paneDragStore.set({ view: null });
    };
  }, [isCenter]);
  return null;
};
