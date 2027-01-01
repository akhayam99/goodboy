import type { StageAddress } from './stageAddress';

type Params = {
  readonly state: StageAddress;
};

export const stageAddressOf = ({ state }: Params): Omit<StageAddress, 'drawerGrid'> => ({
  shellStage: state.shellStage,
  currentWorkspaceId: state.currentWorkspaceId,
  currentSessionId: state.currentSessionId,
  openBoardWorkspaceId: state.openBoardWorkspaceId,
  appStudio: state.appStudio,
});
