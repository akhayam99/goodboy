import type { VoiceState, VoiceTurnEntry } from '../../store/slices/voice/state';

type Params = {
  readonly state: Pick<VoiceState, 'voiceTurns' | 'voiceTurnIds'>;
};

export const voiceTurnListOf = ({ state }: Params): ReadonlyArray<VoiceTurnEntry> =>
  state.voiceTurnIds.flatMap((id) => state.voiceTurns[id] ?? []);
