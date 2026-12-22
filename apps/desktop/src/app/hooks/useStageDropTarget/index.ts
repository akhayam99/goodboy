import { useEffect, type RefObject } from 'react';
import { paneDropRegistry, paneMinWidthOf, paneRectsOf } from '@goodboy/ui';
import { dockFrameProbe, shellFrameOf } from '@goodboy/ui/dock-frame';
import { useAppStore } from '../../../store';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import { stageFitHintsOf } from '../../../store/slices/shellStage/stageFitHintsOf';
import { sessionTitle } from '../../../shared/utils/sessionTitle';
import { selectStageTree } from '../../../shared/navigation/selectStageTree';
import { dropOnStage } from '../../components/MainRegion/stage/dropOnStage';
import { stageCellBoxesOf } from '../../components/MainRegion/stage/stageCellBoxesOf';
import { stageJudgementOf } from '../../components/MainRegion/stage/stageJudgementOf';
import { stageLandingOf } from '../../components/MainRegion/stage/stageLandingOf';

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
          judge: ({ id, zone, twinId }) => {
            const state = useAppStore.getState();
            const box = rootRef.current?.getBoundingClientRect();
            const zoneId = zone.kind === 'swap' ? zone.targetId : zone.anchorId;
            const zoneSession = sessionById(state.sessions, zoneId);
            const twin = twinId === undefined ? undefined : sessionById(state.sessions, twinId);
            return stageJudgementOf({
              tree: selectStageTree({ state }),
              anchorId: state.currentSessionId,
              draggedId: id,
              isDraggedKnown: sessionById(state.sessions, id) !== undefined,
              zone,
              zoneTitle: zoneSession === undefined ? '' : sessionTitle({ session: zoneSession }),
              twinTitle: twin === undefined ? null : sessionTitle({ session: twin }),
              hints: stageFitHintsOf({ state }),
              width: box?.width ?? 0,
              height: box?.height ?? 0,
            });
          },
          landing: ({ id, zone }) => {
            const state = useAppStore.getState();
            const surfaces = rootRef.current?.querySelector('[data-stage-surfaces]');
            const box = surfaces?.getBoundingClientRect();
            return box === undefined
              ? null
              : stageLandingOf({
                  tree: selectStageTree({ state }),
                  anchorId: state.currentSessionId,
                  draggedId: id,
                  zone,
                  origin: { x: box.x, y: box.y },
                  width: box.width,
                  height: box.height,
                  pageWidthOf: ({ tree, width, height }) => {
                    const answer = dockFrameProbe.frameOf({
                      pageMinWidth: paneMinWidthOf({ tree }),
                    });
                    return answer === null
                      ? width
                      : (shellFrameOf({
                          grid: answer.grid,
                          boxes: answer.next.boxes,
                          page: {
                            rect: { x: 0, y: 0, width, height },
                            now: answer.now,
                            next: answer.next,
                          },
                        }).page?.width ?? width);
                  },
                });
          },
          frames: ({ width }) => {
            const state = useAppStore.getState();
            const box = rootRef.current
              ?.querySelector('[data-stage-surfaces]')
              ?.getBoundingClientRect();
            if (box === undefined) {
              return null;
            }
            const tree = selectStageTree({ state });
            const soloId = state.currentSessionId;
            if (tree === null) {
              return soloId === null
                ? null
                : [{ id: soloId, rect: { x: box.x, y: box.y, width, height: box.height } }];
            }
            return paneRectsOf({ tree, width, height: box.height }).map(({ id, ...rect }) => ({
              id,
              rect: { ...rect, x: rect.x + box.x, y: rect.y + box.y },
            }));
          },
          element: ({ id }) =>
            Array.from(
              rootRef.current?.querySelectorAll<HTMLElement>(
                '[data-pane-cell], [data-pane-solo]',
              ) ?? [],
            ).find(
              (candidate) =>
                candidate.getAttribute('data-pane-cell') === id ||
                candidate.getAttribute('data-pane-solo') === id,
            ) ?? null,
          isKnown: ({ id }) => sessionById(useAppStore.getState().sessions, id) !== undefined,
          subscribe: ({ listener }) =>
            useAppStore.subscribe((state, before) => {
              if (
                state.sessions !== before.sessions ||
                state.shellStage !== before.shellStage ||
                state.currentSessionId !== before.currentSessionId
              ) {
                listener();
              }
            }),
          onDrop: ({ id, zone }) => dropOnStage({ request: { id, zone } }),
        },
      }),
    [rootRef],
  );
};
