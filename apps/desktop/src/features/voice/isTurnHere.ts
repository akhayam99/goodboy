import type { AppStore } from '../../store/store';
import { voiceWorkspaceOf } from './voiceWorkspaceOf';

type Params = {
  readonly state: AppStore;
  readonly turnId: string;
};

export const isTurnHere = ({ state, turnId }: Params): boolean => {
  const turn = state.voiceTurns[turnId];
  return (
    turn !== undefined &&
    (turn.workspaceId === null || turn.workspaceId === voiceWorkspaceOf({ state }))
  );
};
