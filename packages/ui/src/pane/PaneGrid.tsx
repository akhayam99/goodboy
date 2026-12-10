import { PaneGridNode, type PaneCellParams, type PaneWeightsParams } from './PaneGridNode';
import type { ReactNode } from 'react';
import type { PaneNode } from './paneTree';

export type PaneGridProps = {
  readonly tree: PaneNode;
  readonly focusId: string | null;
  readonly renderCell: (params: PaneCellParams) => ReactNode;
  readonly onWeights: (params: PaneWeightsParams) => void;
  readonly onCommit: (params: PaneWeightsParams) => void;
  readonly separatorLabel?: string;
  readonly labelOf?: (params: PaneCellParams) => string;
};

export const PaneGrid = ({
  tree,
  focusId,
  renderCell,
  onWeights,
  onCommit,
  separatorLabel = 'Resize the sessions',
  labelOf,
}: PaneGridProps) => (
  <div data-pane-grid="" className="flex h-full min-h-0 w-full min-w-0">
    <PaneGridNode
      node={tree}
      path={[]}
      focusId={focusId}
      renderCell={renderCell}
      onWeights={onWeights}
      onCommit={onCommit}
      separatorLabel={separatorLabel}
      {...(labelOf !== undefined && { labelOf })}
    />
  </div>
);
