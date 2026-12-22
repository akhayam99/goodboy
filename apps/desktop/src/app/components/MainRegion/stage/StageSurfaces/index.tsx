import { useCallback, useRef, useState, type CSSProperties } from 'react';
import {
  cn,
  PANE_LIMITS,
  paneGuttersOf,
  paneRectsOf,
  paneWeightsAfterDrag,
  paneWithWeights,
  SplitHandle,
  usePaneSize,
  type PaneNode,
} from '@goodboy/ui';
import { useLayoutMotion } from '@goodboy/ui/layout-motion';
import type { SessionId, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { sessionById } from '../../../../../store/slices/sessions/sessionIndex';
import { sessionTitle } from '../../../../../shared/utils/sessionTitle';
import { stageLabelOf } from '../stageLabelOf';
import { useStageIsCrushed } from '../../../../hooks/useStageIsCrushed';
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

const SEPARATOR_LABEL = 'Resize the sessions';

export const StageSurfaces = ({ workspaceId, tree: savedTree, activeId, ids }: Props) => {
  const size = usePaneSize();
  const isCrushed = useStageIsCrushed({
    tree: savedTree,
    width: size.width,
    height: size.height,
  });
  const tree = isCrushed ? null : savedTree;
  const [draft, setDraft] = useState<PaneNode | null>(null);
  const resize = useAppStore((state) => state.resizeStage);
  const sessions = useAppStore((state) => state.sessions);
  const shown = draft ?? tree;
  const rootRef = useRef<HTMLElement | null>(null);
  const sizeRef = size.ref;
  const setRoot = useCallback(
    (node: HTMLElement | null) => {
      rootRef.current = node;
      sizeRef(node);
    },
    [sizeRef],
  );
  useLayoutMotion({
    signature: JSON.stringify(shown),
    rootRef,
    framesOf: stageLayoutFramesOf,
  });
  const rects = paneRectsOf({ tree: shown, width: size.width, height: size.height });
  const gutters = paneGuttersOf({ tree: shown, width: size.width, height: size.height });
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
                style={{ left: rect.x, top: rect.y, width: rect.width, height: rect.height }}
              />
            ))}
      {tree === null
        ? null
        : gutters.map((gutter) => {
            const isRow = gutter.axis === 'row';
            const min = isRow ? PANE_LIMITS.minWidthPx : PANE_LIMITS.minHeightPx;
            const first = gutter.weights[gutter.index] ?? 0;
            const next = gutter.weights[gutter.index + 1] ?? 0;
            const pair = (first + next) * gutter.room;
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
                  min={min}
                  max={Math.max(min, pair - min)}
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
                  onCommit={(value) => {
                    const committed = change({ value });
                    setDraft(committed);
                    const weights = paneWeightsAfterDrag({
                      weights: gutter.weights,
                      index: gutter.index,
                      size: value,
                      room: gutter.room,
                    });
                    void resize({ workspaceId, path: gutter.path, weights }).then(() =>
                      setDraft(null),
                    );
                  }}
                />
              </div>
            );
          })}
    </div>
  );
};
