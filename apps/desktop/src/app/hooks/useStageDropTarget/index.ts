import { useEffect, type RefObject } from 'react';
import {
  paneDropRegistry,
  paneIsCrushedOf,
  paneMinWidthOf,
  paneRectsOf,
  paneRemoveTool,
} from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import { stageFitHintsOf } from '../../../store/slices/shellStage/stageFitHintsOf';
import { sessionTitle } from '../../../shared/utils/sessionTitle';
import { selectStageViewTree } from '../../../shared/navigation/selectStageViewTree';
import { dropOnStage } from '../../components/MainRegion/stage/dropOnStage';
import { stageCellBoxesOf } from '../../components/MainRegion/stage/stageCellBoxesOf';
import { stageJudgementOf } from '../../components/MainRegion/stage/stageJudgementOf';
import { stageLandingOf } from '../../components/MainRegion/stage/stageLandingOf';
import { stageNextTreeOf } from '../../components/MainRegion/stage/stageNextTreeOf';
import { stagePageWidthOf } from '../../../features/session/toolPlaces/stagePageWidthOf';
import { STAGE_STRIP_PX } from '../../components/MainRegion/stage/stageStripPx';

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
              tree: selectStageViewTree({ state }),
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
                  tree: selectStageViewTree({ state }),
                  anchorId: state.currentSessionId,
                  draggedId: id,
                  zone,
                  origin: { x: box.x, y: box.y },
                  width: box.width,
                  height: box.height,
                  pageWidthOf: stagePageWidthOf,
                });
          },
          pageMinWidth: ({ id, zone }) => {
            const state = useAppStore.getState();
            const next = stageNextTreeOf({
              tree: selectStageViewTree({ state }),
              draggedId: id,
              zone,
            });
            return next === null ? null : paneMinWidthOf({ tree: next });
          },
          frames: ({ width, height, without }) => {
            const state = useAppStore.getState();
            const box = rootRef.current
              ?.querySelector('[data-stage-surfaces]')
              ?.getBoundingClientRect();
            if (box === undefined) {
              return null;
            }
            const whole = selectStageViewTree({ state });
            const tree =
              whole === null || without === undefined
                ? whole
                : paneRemoveTool({ tree: whole, key: without });
            const soloId = state.currentSessionId;
            if (tree === null) {
              return soloId === null
                ? null
                : [{ id: soloId, rect: { x: box.x, y: box.y, width, height } }];
            }
            if (soloId !== null && paneIsCrushedOf({ tree, width, height, wasCrushed: false })) {
              const rect = {
                x: box.x,
                y: box.y + STAGE_STRIP_PX,
                width,
                height: height - STAGE_STRIP_PX,
              };
              return [{ id: soloId, rect }];
            }
            return paneRectsOf({ tree, width, height }).map(({ id, ...rect }) => ({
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
