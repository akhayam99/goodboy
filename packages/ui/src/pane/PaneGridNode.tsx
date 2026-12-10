import type { CSSProperties, ReactNode } from 'react';
import { cn } from '../cn';
import { SplitHandle } from '../components/SplitHandle';
import { PANE_LIMITS } from './paneLimits';
import type { PaneNode, PanePath } from './paneTree';
import { paneWeightsAfterDrag } from './paneWeightsAfterDrag';
import { usePaneSize } from './usePaneSize';

export type PaneCellParams = {
  readonly id: string;
};

export type PaneWeightsParams = {
  readonly path: PanePath;
  readonly weights: ReadonlyArray<number>;
};

type Props = {
  readonly node: PaneNode;
  readonly path: PanePath;
  readonly focusId: string | null;
  readonly renderCell: (params: PaneCellParams) => ReactNode;
  readonly onWeights: (params: PaneWeightsParams) => void;
  readonly onCommit: (params: PaneWeightsParams) => void;
  readonly separatorLabel: string;
  readonly labelOf?: (params: PaneCellParams) => string;
};

export const PaneGridNode = ({
  node,
  path,
  focusId,
  renderCell,
  onWeights,
  onCommit,
  separatorLabel,
  labelOf,
}: Props) => {
  const size = usePaneSize();
  if (node.kind === 'leaf') {
    const isFocused = node.id === focusId;
    return (
      <div
        data-pane-cell={node.id}
        role={labelOf === undefined ? undefined : 'group'}
        aria-label={labelOf?.({ id: node.id })}
        data-pane-focused={isFocused ? '' : undefined}
        className={cn(
          'relative flex min-h-0 min-w-0 flex-1 flex-col overflow-clip rounded-frame border bg-background',
          isFocused ? 'border-focus-ring' : 'border-frame-edge',
        )}
      >
        {renderCell({ id: node.id })}
      </div>
    );
  }
  const isRow = node.axis === 'row';
  const extent = isRow ? size.width : size.height;
  const room = extent - PANE_LIMITS.gapPx * (node.children.length - 1);
  const min = isRow ? PANE_LIMITS.minWidthPx : PANE_LIMITS.minHeightPx;
  const tracks = node.children
    .map((_, index) => {
      const track = `minmax(0,${node.weights[index] ?? 0}fr)`;
      return index === node.children.length - 1 ? track : `${track} ${PANE_LIMITS.gapPx}px`;
    })
    .join(' ');
  const style: CSSProperties = isRow
    ? { gridTemplateColumns: tracks, gridTemplateRows: 'minmax(0,1fr)' }
    : { gridTemplateRows: tracks, gridTemplateColumns: 'minmax(0,1fr)' };
  return (
    <div
      ref={size.ref}
      data-pane-split={node.axis}
      style={style}
      className="grid min-h-0 min-w-0 flex-1"
    >
      {node.children.flatMap((child, index) => {
        const track = index * 2 + 1;
        const placement: CSSProperties = isRow ? { gridColumn: track } : { gridRow: track };
        const cell = (
          <div key={`cell-${index}`} style={placement} className="flex min-h-0 min-w-0">
            <PaneGridNode
              node={child}
              path={[...path, index]}
              focusId={focusId}
              renderCell={renderCell}
              onWeights={onWeights}
              onCommit={onCommit}
              separatorLabel={separatorLabel}
              {...(labelOf !== undefined && { labelOf })}
            />
          </div>
        );
        if (index === node.children.length - 1) {
          return [cell];
        }
        const pair = ((node.weights[index] ?? 0) + (node.weights[index + 1] ?? 0)) * room;
        const gutterPlacement: CSSProperties = isRow
          ? { gridColumn: track + 1 }
          : { gridRow: track + 1 };
        const handle = (
          <div
            key={`gutter-${index}`}
            data-pane-gutter=""
            style={gutterPlacement}
            className={cn('flex min-h-0 min-w-0', isRow ? 'justify-center' : 'items-center')}
          >
            <SplitHandle
              side={isRow ? 'left' : 'top'}
              value={(node.weights[index] ?? 0) * room}
              min={min}
              max={Math.max(min, pair - min)}
              ariaLabel={separatorLabel}
              onChange={(next) =>
                onWeights({
                  path,
                  weights: paneWeightsAfterDrag({ weights: node.weights, index, size: next, room }),
                })
              }
              onCommit={(next) =>
                onCommit({
                  path,
                  weights: paneWeightsAfterDrag({ weights: node.weights, index, size: next, room }),
                })
              }
            />
          </div>
        );
        return [cell, handle];
      })}
    </div>
  );
};
