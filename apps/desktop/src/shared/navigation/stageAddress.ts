import type { AppState } from '../../store/types';

export type StageAddress = Pick<
  AppState,
  | 'shellStage'
  | 'currentWorkspaceId'
  | 'currentSessionId'
  | 'openBoardWorkspaceId'
  | 'drawerGrid'
  | 'appStudio'
>;
