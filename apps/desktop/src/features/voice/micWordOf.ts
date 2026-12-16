import type { Plan } from '../commands/plan';
import type { VoiceHeardVerdict, VoiceMic } from '../../store/slices/voice/state';

type Params = {
  readonly mic: VoiceMic;
  readonly verdict: VoiceHeardVerdict;
  readonly planStatus: Plan['status'] | null;
};

export const micWordOf = ({ mic, verdict, planStatus }: Params): VoiceMic => {
  if (mic !== 'ready') {
    return mic;
  }
  return verdict === 'working' || planStatus === 'running' ? 'working' : 'ready';
};
