import { useCallback, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import {
  DOCK_FOCUS_PAGE,
  paneGuttersOf,
  paneRectsOf,
  usePaneSize,
  type PaneLeafRect,
  type PaneNode,
} from '@goodboy/ui';
import { useLayoutMotion } from '@goodboy/ui/layout-motion';
import type { SessionId, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { sessionById } from '../../../../../store/slices/sessions/sessionIndex';
import { sessionTitle } from '../../../../../shared/utils/sessionTitle';
import { selectFocusedPlace } from '../../../../../shared/navigation/selectFocusedPlace';
import { stagePlaceTitleOf } from '../../../../../shared/navigation/stagePlaceTitleOf';
import { stageViewTitleOf } from '../../../../../shared/navigation/stageViewTitleOf';
import type { StagePlaceId } from '../../../../../store/slices/shellStage/stagePlaceIds';
import { stagePlaceIdOf } from '../../../../../store/slices/shellStage/stagePlaceIdOf';
import { stagedKeysShownOf } from '../../../../../shared/navigation/stagedKeysShownOf';
import { dockToolLabelOf } from '../../../../../features/session/toolPlaces/dockToolLabelOf';
import { panelFocusKeyOf } from '../../../../../store/slices/drawer/panelFocusKeyOf';
import { shellPanelsOf } from '../../../../../store/slices/drawer/shellPanelsOf';
import { selectStagedFocus } from '../../../../../shared/shellFocus/selectStagedFocus';
import { stageLabelOf } from '../stageLabelOf';
import { StageStrip } from '../StageStrip';
import { STAGE_STRIP_PX } from '../stageStripPx';
import { useStageIsCrushed } from '../../../../hooks/useStageIsCrushed';
import { useStageFramesAtRest } from '../../../../hooks/useStageFramesAtRest';
import { StageGutters } from '../StageGutters';
import { StagePlaceCell } from '../StagePlaceCell';
import { StageSurface } from '../StageSurface';
import { StageToolCell } from '../StageToolCell';
import { stagePlaceCellsOf } from './stagePlaceCellsOf';
import { stageLayoutFramesOf } from './stageLayoutFramesOf';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly tree: PaneNode | null;
  readonly activeId: SessionId | null;
  readonly ids: ReadonlyArray<SessionId>;
  readonly soloPlace?: StagePlaceId | null;
};

type CellParams = {
  readonly cell: PaneLeafRect;
};

export const StageSurfaces = ({ workspaceId, tree, activeId, ids, soloPlace = null }: Props) => {
  const size = usePaneSize();
  const isCrushed = useStageIsCrushed({
    tree,
    width: size.width,
    height: size.height,
  });
  const [draft, setDraft] = useState<PaneNode | null>(null);
  const sessions = useAppStore((state) => state.sessions);
  const shown = draft ?? tree;
  const focusedTool = useAppStore((state) => selectStagedFocus({ state }));
  const isPageFocused = useAppStore(
    (state) => panelFocusKeyOf({ panels: shellPanelsOf({ state }) }) === DOCK_FOCUS_PAGE,
  );
  const focusedPlace = useAppStore((state) => selectFocusedPlace({ state }));
  const maximizedPlace = useAppStore((state) =>
    stagePlaceIdOf({ id: state.shellStageMaximized[workspaceId] ?? '' }),
  );
  const maximizedTool = useAppStore((state) => {
    const key = state.maximizedDock ?? null;
    return key !== null && stagedKeysShownOf({ state }).includes(key) ? key : null;
  });
  const wholeId = maximizedTool ?? maximizedPlace;
  const shownAloneId = isCrushed ? (focusedTool ?? focusedPlace ?? activeId) : null;
  const aloneId = tree === null ? null : (wholeId ?? shownAloneId);
  const isStripShown = isCrushed && wholeId === null;
  const rootRef = useRef<HTMLElement | null>(null);
  const sizeRef = size.ref;
  const { measure } = size;
  const savedSignature = JSON.stringify(tree);
  useLayoutEffect(() => measure(), [savedSignature, measure]);
  const setRoot = useCallback(
    (node: HTMLElement | null) => {
      rootRef.current = node;
      sizeRef(node);
    },
    [sizeRef],
  );
  useLayoutMotion({
    signature: JSON.stringify([shown, aloneId]),
    rootRef,
    framesOf: stageLayoutFramesOf,
  });
  const cells = paneRectsOf({ tree: shown, width: size.width, height: size.height });
  const views = cells.filter((cell) => !cell.isTool);
  const sessionCount = views.filter(({ id }) => stagePlaceIdOf({ id }) === null).length;
  const top = isStripShown ? STAGE_STRIP_PX : 0;
  const rects =
    aloneId === null
      ? cells
      : cells
          .filter((cell) => cell.id === aloneId)
          .map((cell) => ({
            ...cell,
            x: 0,
            y: top,
            width: size.width,
            height: Math.max(0, size.height - top),
          }));
  const placeCells = stagePlaceCellsOf({ hasTree: tree !== null, soloPlace, views, rects });
  useStageFramesAtRest({ rootRef, rects });
  const gutters =
    aloneId === null ? paneGuttersOf({ tree: shown, width: size.width, height: size.height }) : [];
  const nameOf = ({ cell }: CellParams): string =>
    cell.isTool
      ? dockToolLabelOf({ key: cell.id })
      : (stageViewTitleOf({ sessions, id: cell.id }) ?? '');
  return (
    <div
      ref={setRoot}
      data-stage-surfaces=""
      data-stage-cells={tree === null ? undefined : ''}
      className="relative h-full w-full min-h-0 min-w-0"
    >
      {ids.map((id) => {
        const rect = rects.find((candidate) => !candidate.isTool && candidate.id === id);
        const isCell = rect !== undefined && tree !== null;
        const style: CSSProperties | undefined = isCell
          ? { left: rect.x, top: rect.y, width: rect.width, height: rect.height }
          : undefined;
        return (
          <StageSurface
            key={id}
            workspaceId={workspaceId}
            sessionId={id}
            isInUse={id === activeId}
            isFocused={id === activeId && focusedPlace === null}
            isRinged={id === activeId && isPageFocused && focusedPlace === null}
            isQuiet={isCell && sessionCount > 1 && id !== activeId}
            isVisible={isCell || (tree === null && soloPlace === null && id === activeId)}
            isCell={isCell}
            style={style}
            label={
              tree === null
                ? undefined
                : stageLabelOf({
                    title: sessionTitle({ session: sessionById(sessions, id) }),
                    id,
                    tree,
                  })
            }
          />
        );
      })}
      {placeCells.map(({ placeId, rect }) => (
        <StagePlaceCell
          key={placeId}
          workspaceId={workspaceId}
          placeId={placeId}
          isFocused={tree === null || placeId === focusedPlace}
          isRinged={placeId === focusedPlace && isPageFocused}
          canClose={views.length > 1}
          isCell={tree !== null}
          isVisible={tree === null || rect !== null}
          style={
            rect === null
              ? undefined
              : { left: rect.x, top: rect.y, width: rect.width, height: rect.height }
          }
          label={
            tree === null
              ? ''
              : stageLabelOf({ title: stagePlaceTitleOf({ placeId }), id: placeId, tree })
          }
        />
      ))}
      {tree === null
        ? null
        : rects
            .filter((rect) => rect.isTool)
            .map((rect) => (
              <StageToolCell
                key={rect.id}
                toolKey={rect.id}
                isFocused={rect.id === focusedTool}
                isMaximized={rect.id === maximizedTool}
                style={{ left: rect.x, top: rect.y, width: rect.width, height: rect.height }}
              />
            ))}
      {isStripShown && aloneId !== null ? (
        <StageStrip cells={cells} shownId={aloneId} nameOf={nameOf} />
      ) : null}
      {tree === null ? null : (
        <StageGutters
          workspaceId={workspaceId}
          tree={tree}
          gutters={gutters}
          size={{ width: size.width, height: size.height }}
          rootRef={rootRef}
          onDraft={({ tree: next }) => setDraft(next)}
        />
      )}
    </div>
  );
};
