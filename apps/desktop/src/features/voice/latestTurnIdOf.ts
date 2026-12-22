import type { AppStore } from '../../store/store';
import { isTurnHere } from './isTurnHere';

type Params = {
  readonly state: AppStore;
};

export const latestTurnIdOf = ({ state }: Params): string | null =>
  state.voiceTurnIds.find((turnId) => isTurnHere({ state, turnId })) ?? null;
