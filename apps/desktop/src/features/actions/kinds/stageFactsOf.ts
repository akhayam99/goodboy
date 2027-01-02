import type { PaneSide } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import type { AppState } from '../../../store/types';
import { selectIsInSplit } from '../../../shared/navigation/selectIsInSplit';
import { stageViewKeyOf } from '../../../shared/navigation/stageViewKeyOf';
import { stageMovesOf } from '../../../shared/navigation/stageMovesOf';

type Params = {
  readonly state: AppState;
  readonly sessionId: SessionId;
  readonly isArchived: boolean;
};

type StageFacts = {
  readonly canOpenBeside: boolean;
  readonly isOnStage: boolean;
  readonly isMaximized: boolean;
  readonly stageMoves: ReadonlyArray<PaneSide>;
};

export const stageFactsOf = ({ state, sessionId, isArchived }: Params): StageFacts => {
  const isOnStage = selectIsInSplit({ state, sessionId });
  const key = stageViewKeyOf({ state });
  const workspaceId = state.currentWorkspaceId;
  const isMaximized = workspaceId !== null && state.shellStageMaximized[workspaceId] === sessionId;
  return {
    canOpenBeside:
      !isArchived &&
      !isOnStage &&
      key !== null &&
      key !== sessionId &&
      state.sessions.some((session) => session.id === sessionId),
    isOnStage,
    isMaximized,
    stageMoves: isOnStage ? stageMovesOf({ state, id: sessionId }) : [],
  };
};
