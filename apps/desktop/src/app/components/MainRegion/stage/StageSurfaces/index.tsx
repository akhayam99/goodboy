import { useCallback, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import {
  cn,
  DOCK_FOCUS_PAGE,
  paneGuttersOf,
  paneRectsOf,
  paneWeightsAfterDrag,
  paneWithWeights,
  SplitHandle,
  usePaneSize,
  type PaneLeafRect,
  type PaneNode,
} from '@goodboy/ui';
import { paneGutterLimitsOf } from '@goodboy/ui/pane-grid';
import { useLayoutMotion } from '@goodboy/ui/layout-motion';
import type { SessionId, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { sessionById } from '../../../../../store/slices/sessions/sessionIndex';
import { sessionTitle } from '../../../../../shared/utils/sessionTitle';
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
import { StageSurface } from '../StageSurface';
import { StageToolCell } from '../StageToolCell';
import { stageGutterKeyOf } from './stageGutterKeyOf';
import { stageLayoutFramesOf } from './stageLayoutFramesOf';
import { writeStageGutterLive } from './writeStageGutterLive';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly tree: PaneNode | null;
  readonly activeId: SessionId | null;
  readonly ids: ReadonlyArray<SessionId>;
};

type ChangeParams = {
  readonly value: number;
};

const SEPARATOR_LABEL = 'Resize the two sides';

type CellParams = {
  readonly cell: PaneLeafRect;
};

export const StageSurfaces = ({ workspaceId, tree, activeId, ids }: Props) => {
  const size = usePaneSize();
  const isCrushed = useStageIsCrushed({
    tree,
    width: size.width,
    height: size.height,
  });
  const [draft, setDraft] = useState<PaneNode | null>(null);
  const resize = useAppStore((state) => state.resizeStage);
  const sessions = useAppStore((state) => state.sessions);
  const shown = draft ?? tree;
  const focusedTool = useAppStore((state) => selectStagedFocus({ state }));
  const isPageFocused = useAppStore(
    (state) => panelFocusKeyOf({ panels: shellPanelsOf({ state }) }) === DOCK_FOCUS_PAGE,
  );
  const maximizedTool = useAppStore((state) => {
    const key = state.maximizedDock ?? null;
    return key !== null && stagedKeysShownOf({ state }).includes(key) ? key : null;
  });
  const aloneId =
    tree === null ? null : (maximizedTool ?? (isCrushed ? (focusedTool ?? activeId) : null));
  const isStripShown = isCrushed && maximizedTool === null;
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
  const sessionCount = cells.filter((cell) => !cell.isTool).length;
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
  useStageFramesAtRest({ rootRef, rects });
  const gutters =
    aloneId === null ? paneGuttersOf({ tree: shown, width: size.width, height: size.height }) : [];
  const nameOf = ({ cell }: CellParams): string =>
    cell.isTool
      ? dockToolLabelOf({ key: cell.id })
      : sessionTitle({ session: sessionById(sessions, cell.id) });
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
            isFocused={id === activeId}
            isRinged={id === activeId && isPageFocused}
            isQuiet={isCell && sessionCount > 1 && id !== activeId}
            isVisible={isCell || (tree === null && id === activeId)}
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
      {tree === null
        ? null
        : gutters.map((gutter) => {
            const isRow = gutter.axis === 'row';
            const first = gutter.weights[gutter.index] ?? 0;
            const next = gutter.weights[gutter.index + 1] ?? 0;
            const limits = paneGutterLimitsOf({ tree, gutter });
            const change = ({ value }: ChangeParams) =>
              paneWithWeights({
                tree,
                path: gutter.path,
                weights: paneWeightsAfterDrag({
                  weights: gutter.weights,
                  index: gutter.index,
                  size: value,
                  room: gutter.room,
                }),
              });
            const commit = ({ value }: ChangeParams): void => {
              setDraft(change({ value }));
              const weights = paneWeightsAfterDrag({
                weights: gutter.weights,
                index: gutter.index,
                size: value,
                room: gutter.room,
              });
              void resize({ workspaceId, path: gutter.path, weights }).then(() => setDraft(null));
            };
            return (
              <div
                key={stageGutterKeyOf({ gutter })}
                data-pane-gutter={stageGutterKeyOf({ gutter })}
                style={{
                  left: gutter.rect.x,
                  top: gutter.rect.y,
                  width: gutter.rect.width,
                  height: gutter.rect.height,
                }}
                className={cn('absolute flex', isRow ? 'justify-center' : 'items-center')}
              >
                <SplitHandle
                  side={isRow ? 'left' : 'top'}
                  value={first * gutter.room}
                  min={limits.min}
                  max={limits.max}
                  ariaLabel={SEPARATOR_LABEL}
                  onChange={(value) => {
                    const root = rootRef.current;
                    if (root !== null) {
                      writeStageGutterLive({
                        root,
                        tree: change({ value }),
                        width: size.width,
                        height: size.height,
                      });
                    }
                  }}
                  onCommit={(value) => commit({ value })}
                  onReset={() => commit({ value: ((first + next) * gutter.room) / 2 })}
                />
              </div>
            );
          })}
    </div>
  );
};
