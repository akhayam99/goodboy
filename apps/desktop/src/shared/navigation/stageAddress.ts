import type { AppState } from '../../store/types';

export type StageAddress = Pick<
  AppState,
  | 'shellStage'
  | 'shellStageApart'
  | 'currentWorkspaceId'
  | 'currentSessionId'
  | 'openBoardWorkspaceId'
  | 'drawerGrid'
  | 'appStudio'
>;
