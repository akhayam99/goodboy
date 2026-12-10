import { useEffect, type RefObject } from 'react';
import { paneDropRegistry } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import { selectStageTree } from '../../../shared/navigation/selectStageTree';
import { dropOnStage } from '../../components/MainRegion/stage/dropOnStage';
import { stageCellBoxesOf } from '../../components/MainRegion/stage/stageCellBoxesOf';
import { stageJudgementOf } from '../../components/MainRegion/stage/stageJudgementOf';

type Params = {
  readonly rootRef: RefObject<HTMLElement | null>;
};

export const useStageDropTarget = ({ rootRef }: Params): void => {
  useEffect(
    () =>
      paneDropRegistry.register({
        target: {
          stage: () => {
            const box = rootRef.current?.getBoundingClientRect();
            return box === undefined
              ? null
              : { x: box.x, y: box.y, width: box.width, height: box.height };
          },
          cells: () => {
            const root = rootRef.current;
            const state = useAppStore.getState();
            return root === null
              ? []
              : stageCellBoxesOf({ root, soloId: state.currentSessionId ?? '' });
          },
          judge: ({ id, zone }) => {
            const state = useAppStore.getState();
            const box = rootRef.current?.getBoundingClientRect();
            return stageJudgementOf({
              tree: selectStageTree({ state }),
              anchorId: state.currentSessionId,
              draggedId: id,
              isDraggedKnown: sessionById(state.sessions, id) !== undefined,
              zone,
              width: box?.width ?? 0,
              height: box?.height ?? 0,
            });
          },
          onDrop: ({ id, zone }) => {
            void dropOnStage({ request: { id, zone } });
          },
        },
      }),
    [rootRef],
  );
};
