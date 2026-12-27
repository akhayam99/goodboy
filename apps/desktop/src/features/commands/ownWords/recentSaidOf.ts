import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly said: string;
};

const RECENT_PHRASES = 3;

export const recentSaidOf = ({ state, said }: Params): ReadonlyArray<string> => {
  const workspaceId = state.voiceThread?.workspaceId ?? null;
  const earlier = state.voiceTurnIds
    .flatMap((id) => {
      const turn = state.voiceTurns[id];
      if (turn === undefined || turn.origin !== 'user' || turn.workspaceId !== workspaceId) {
        return [];
      }
      const heard = turn.items.find((item) => item.kind === 'heard');
      return [heard?.raw ?? turn.said];
    })
    .filter((line) => line !== said);
  return [said, ...earlier.slice(0, RECENT_PHRASES)];
};
