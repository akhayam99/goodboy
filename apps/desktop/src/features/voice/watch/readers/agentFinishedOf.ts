import { brandId, type AgentId, type VoiceFocusRef } from '@goodboy/types';
import type { AppStore } from '../../../../store/store';
import { GONE, type WatchRead } from '../watchRead';

type Params = {
  readonly state: AppStore;
  readonly ref: VoiceFocusRef;
};

export const agentFinishedOf = ({ state, ref }: Params): WatchRead => {
  const turn = state.agentTurnState[brandId<AgentId>({ value: ref.id })];
  if (turn === undefined) {
    return GONE;
  }
  return { isGone: false, isMet: turn.kind !== 'running', headSha: null };
};
