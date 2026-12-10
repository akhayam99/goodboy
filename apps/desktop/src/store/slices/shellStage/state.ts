import type { PaneNode } from '@goodboy/ui';
import type { SessionId, WorkspaceId } from '@goodboy/types';

export type ShellStageState = {
  readonly shellStage: Readonly<Record<WorkspaceId, PaneNode>>;
  readonly shellStageNotice: Readonly<Record<WorkspaceId, string | null>>;
  readonly shellStageMaximized: Readonly<Record<WorkspaceId, SessionId | null>>;
};

export const shellStageInitialState: ShellStageState = {
  shellStage: {},
  shellStageNotice: {},
  shellStageMaximized: {},
};
