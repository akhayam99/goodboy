import type { AppStore } from '../../store/store';
import { latestTurnIdOf } from './latestTurnIdOf';
import { openChoiceOf } from './openChoiceOf';

type Params = {
  readonly state: AppStore;
};

export const openChoiceTurnIdOf = ({ state }: Params): string | null => {
  const id = latestTurnIdOf({ state });
  const turn = id === null ? undefined : state.voiceTurns[id];
  return turn !== undefined && openChoiceOf({ items: turn.items }) !== null ? turn.id : null;
};
