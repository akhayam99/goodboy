import { useState, type ReactNode } from 'react';
import { PaneGrid, paneWithWeights, type PaneNode, type PaneWeightsParams } from '@goodboy/ui';
import type { SessionId, WorkspaceId } from '@goodboy/types';
import { brandId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { sessionById } from '../../../../store/slices/sessions/sessionIndex';
import { sessionTitle } from '../../../../shared/utils/sessionTitle';
import { StageCell } from './StageCell';
import { stageLabelOf } from './stageLabelOf';

type SurfaceParams = {
  readonly sessionId: SessionId;
};

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly tree: PaneNode;
  readonly focusId: SessionId | null;
  readonly renderSurface: (params: SurfaceParams) => ReactNode;
};

export const StageGrid = ({ workspaceId, tree, focusId, renderSurface }: Props) => {
  const [draft, setDraft] = useState<PaneNode | null>(null);
  const resize = useAppStore((state) => state.resizeStage);
  const sessions = useAppStore((state) => state.sessions);
  return (
    <PaneGrid
      tree={draft ?? tree}
      focusId={focusId}
      labelOf={({ id }) =>
        stageLabelOf({
          title: sessionTitle({ session: sessionById(sessions, id) }),
          id,
          tree,
        })
      }
      renderCell={({ id }) => (
        <StageCell sessionId={id} isFocused={id === focusId}>
          {renderSurface({ sessionId: brandId<SessionId>({ value: id }) })}
        </StageCell>
      )}
      onWeights={({ path, weights }: PaneWeightsParams) =>
        setDraft(paneWithWeights({ tree, path, weights }))
      }
      onCommit={({ path, weights }: PaneWeightsParams) => {
        void resize({ workspaceId, path, weights }).then(() => setDraft(null));
      }}
    />
  );
};
