import type { PaneNode } from '@goodboy/ui';
import type { SessionId, WorkspaceId } from '@goodboy/types';

export type StageUndone = {
  readonly from: PaneNode | null;
  readonly to: PaneNode | null;
};

export type ShellStageState = {
  readonly shellStage: Readonly<Record<WorkspaceId, PaneNode>>;
  readonly shellStageNotice: Readonly<Record<WorkspaceId, string | null>>;
  readonly shellStageMaximized: Readonly<Record<WorkspaceId, SessionId | null>>;
  readonly shellStageUndone: StageUndone | null;
};

export const shellStageInitialState: ShellStageState = {
  shellStage: {},
  shellStageNotice: {},
  shellStageMaximized: {},
  shellStageUndone: null,
};
