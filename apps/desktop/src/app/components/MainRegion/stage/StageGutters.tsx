import type { RefObject } from 'react';
import {
  cn,
  paneWeightsAfterDrag,
  paneWithWeights,
  SplitHandle,
  type PaneGutter,
  type PaneNode,
  type PaneRect,
} from '@goodboy/ui';
import { paneGutterLimitsOf } from '@goodboy/ui/pane-grid';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { stageGutterKeyOf } from './StageSurfaces/stageGutterKeyOf';
import { writeStageGutterLive } from './StageSurfaces/writeStageGutterLive';

type DraftParams = {
  readonly tree: PaneNode | null;
};

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly tree: PaneNode;
  readonly gutters: ReadonlyArray<PaneGutter>;
  readonly size: Pick<PaneRect, 'width' | 'height'>;
  readonly rootRef: RefObject<HTMLElement | null>;
  readonly onDraft: (params: DraftParams) => void;
};

type ChangeParams = {
  readonly gutter: PaneGutter;
  readonly value: number;
};

const SEPARATOR_LABEL = 'Resize the two sides';

export const StageGutters = ({ workspaceId, tree, gutters, size, rootRef, onDraft }: Props) => {
  const resize = useAppStore((state) => state.resizeStage);
  const weightsOf = ({ gutter, value }: ChangeParams): ReadonlyArray<number> =>
    paneWeightsAfterDrag({
      weights: gutter.weights,
      index: gutter.index,
      size: value,
      room: gutter.room,
    });
  const treeOf = ({ gutter, value }: ChangeParams): PaneNode =>
    paneWithWeights({ tree, path: gutter.path, weights: weightsOf({ gutter, value }) });
  const commit = ({ gutter, value }: ChangeParams): void => {
    onDraft({ tree: treeOf({ gutter, value }) });
    void resize({ workspaceId, path: gutter.path, weights: weightsOf({ gutter, value }) }).then(
      () => onDraft({ tree: null }),
    );
  };
  return gutters.map((gutter) => {
    const isRow = gutter.axis === 'row';
    const first = gutter.weights[gutter.index] ?? 0;
    const next = gutter.weights[gutter.index + 1] ?? 0;
    const limits = paneGutterLimitsOf({ tree, gutter });
    const key = stageGutterKeyOf({ gutter });
    return (
      <div
        key={key}
        data-pane-gutter={key}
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
              writeStageGutterLive({ root, tree: treeOf({ gutter, value }), ...size });
            }
          }}
          onCommit={(value) => commit({ gutter, value })}
          onReset={() => commit({ gutter, value: ((first + next) * gutter.room) / 2 })}
        />
      </div>
    );
  });
};
