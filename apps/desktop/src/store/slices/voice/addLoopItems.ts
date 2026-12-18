import type { VoiceTurnItem } from '../../../features/voice/loop/voiceLoopTypes';
import type { SetFn } from './types';

type Params = {
  readonly set: SetFn;
  readonly loopId: string;
  readonly items: ReadonlyArray<VoiceTurnItem>;
};

export const addLoopItems = ({ set, loopId, items }: Params): void => {
  set((state) =>
    state.voiceLoop === null || state.voiceLoop.id !== loopId
      ? {}
      : { voiceLoop: { ...state.voiceLoop, items: [...state.voiceLoop.items, ...items] } },
  );
};
