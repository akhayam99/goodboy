import type { AppState } from '../../store/types';
import { selectHasOpenTool } from './selectHasOpenTool';
import { selectIsMainEmpty } from './selectIsMainEmpty';
import type { StageAddress } from './stageAddress';

type Params = {
  readonly state: StageAddress & Pick<AppState, 'openSessionDraftWorkspaceId'>;
};

export const selectIsPageYielded = ({ state }: Params): boolean =>
  state.appStudio === null && selectIsMainEmpty({ state }) && selectHasOpenTool({ state });
