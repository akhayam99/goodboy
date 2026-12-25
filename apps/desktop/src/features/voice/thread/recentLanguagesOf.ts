import type { AppStore } from '../../../store/store';
import { voiceWorkspaceOf } from '../voiceWorkspaceOf';

type Params = {
  readonly state: AppStore;
  readonly turnId: string | null;
};

export const recentLanguagesOf = ({ state, turnId }: Params): ReadonlyArray<string> => {
  const current = turnId === null ? undefined : state.voiceTurns[turnId];
  const workspaceId = current === undefined ? voiceWorkspaceOf({ state }) : current.workspaceId;
  return state.voiceTurnIds.flatMap((id) => {
    const turn = state.voiceTurns[id];
    return id === turnId || turn === undefined || turn.workspaceId !== workspaceId
      ? []
      : turn.languages.slice(0, 1);
  });
};
