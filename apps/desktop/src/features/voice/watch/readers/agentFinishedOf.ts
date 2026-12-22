import { brandId, type AgentId, type TurnState, type VoiceFocusRef } from '@goodboy/types';
import type { AppStore } from '../../../../store/store';
import { GONE, type WatchRead } from '../watchRead';

type Params = {
  readonly state: AppStore;
  readonly ref: VoiceFocusRef;
};

type KindParams = {
  readonly kind: TurnState['kind'];
};

const isTurnOver = ({ kind }: KindParams): boolean =>
  kind === 'idle' || kind === 'ended' || kind === 'error';

export const agentFinishedOf = ({ state, ref }: Params): WatchRead => {
  const turn = state.agentTurnState[brandId<AgentId>({ value: ref.id })];
  if (turn === undefined) {
    return GONE;
  }
  return { isGone: false, isMet: isTurnOver({ kind: turn.kind }), headSha: null };
};
