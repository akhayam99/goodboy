import type { WorkspaceId } from '@goodboy/types';

export type HomeState = {
  readonly openBoardWorkspaceId: WorkspaceId | null;
};

export const homeInitialState: HomeState = {
  openBoardWorkspaceId: null,
};
