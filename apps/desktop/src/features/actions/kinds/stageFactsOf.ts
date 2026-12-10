import { paneLeavesOf, paneNeighbourOf, type PaneSide } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import type { AppState } from '../../../store/types';
import { selectStageTree } from '../../../shared/navigation/selectStageTree';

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

const SIDES: ReadonlyArray<PaneSide> = ['left', 'right', 'top', 'bottom'];

export const stageFactsOf = ({ state, sessionId, isArchived }: Params): StageFacts => {
  const tree = selectStageTree({ state });
  const ids = tree === null ? [] : paneLeavesOf({ tree }).map((leaf) => leaf.id);
  const isOnStage =
    ids.length > 1 &&
    ids.includes(sessionId) &&
    state.currentSessionId !== null &&
    ids.includes(state.currentSessionId);
  const workspaceId = state.currentWorkspaceId;
  const isMaximized = workspaceId !== null && state.shellStageMaximized[workspaceId] === sessionId;
  return {
    canOpenBeside:
      !isArchived &&
      state.currentSessionId !== null &&
      state.currentSessionId !== sessionId &&
      state.sessions.some((session) => session.id === sessionId),
    isOnStage,
    isMaximized,
    stageMoves: isOnStage
      ? SIDES.filter((side) => paneNeighbourOf({ tree, fromId: sessionId, side }) !== null)
      : [],
  };
};
