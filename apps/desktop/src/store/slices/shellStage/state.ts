import type { PaneNode } from '@goodboy/ui';
import type { SessionId, WorkspaceId } from '@goodboy/types';
import type { StudioPlace } from '../navigation/studio';
import type { StagePlaceId, StageViewId } from './stagePlaceIds';

export type StageUndone = {
  readonly from: PaneNode | null;
  readonly to: PaneNode | null;
};

export type ShellStageState = {
  readonly shellStage: Readonly<Record<WorkspaceId, PaneNode>>;
  readonly shellStageNotice: Readonly<Record<WorkspaceId, string | null>>;
  readonly shellStageMaximized: Readonly<Record<WorkspaceId, StageViewId | null>>;
  readonly shellStageFocus: StagePlaceId | null;
  readonly shellStageUndone: StageUndone | null;
  readonly shellStageApart: SessionId | null;
  readonly shellStageStudios: Readonly<Partial<Record<StagePlaceId, StudioPlace>>>;
};

export const shellStageInitialState: ShellStageState = {
  shellStage: {},
  shellStageNotice: {},
  shellStageMaximized: {},
  shellStageFocus: null,
  shellStageUndone: null,
  shellStageApart: null,
  shellStageStudios: {},
};
