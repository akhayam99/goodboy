import { useAppStore } from '../../../../store';
import type { VoiceConfirmWait } from '../../../../store/slices/voice/state';

type Params = {
  readonly planId: string;
  readonly stepIndex: number;
};

export const useConfirmWait = ({ planId, stepIndex }: Params): VoiceConfirmWait | null =>
  useAppStore((state) => {
    const wait = state.voiceConfirmWait;
    return wait?.planId === planId && wait.stepIndex === stepIndex ? wait : null;
  });
