import type { VoiceLoop } from '../../../../features/voice/loop/voiceLoopTypes';
import type { SetFn } from '../types';

type Params = {
  readonly set: SetFn;
  readonly loopId: string;
  readonly patch: Partial<VoiceLoop>;
};

export const patchLoop = ({ set, loopId, patch }: Params): void => {
  set((state) =>
    state.voiceLoop === null || state.voiceLoop.id !== loopId
      ? {}
      : { voiceLoop: { ...state.voiceLoop, ...patch } },
  );
};
