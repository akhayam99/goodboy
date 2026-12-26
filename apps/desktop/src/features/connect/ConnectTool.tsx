import type { WorkspaceId } from '@goodboy/types';
import type { ConnectNeed } from './connectNeed';
import { GitlabConnect } from './tools/GitlabConnect';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly tool: 'gitlab';
  readonly need?: ConnectNeed;
  readonly why?: string | null;
  readonly hasHead?: boolean;
  readonly isFlat?: boolean;
  readonly shouldTakeFocus?: boolean;
  readonly onDone: () => void;
  readonly onClose?: (() => void) | null;
};

export const ConnectTool = ({
  workspaceId,
  tool,
  need = 'read',
  why = null,
  hasHead = true,
  isFlat = false,
  onClose = null,
  shouldTakeFocus = onClose !== null,
  onDone,
}: Props) => (
  <GitlabConnect
    key={`${workspaceId}:${tool}`}
    workspaceId={workspaceId}
    need={need}
    why={why}
    hasHead={hasHead}
    isFlat={isFlat}
    shouldTakeFocus={shouldTakeFocus}
    onDone={onDone}
    onClose={onClose}
  />
);
