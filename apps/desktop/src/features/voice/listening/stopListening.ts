import { formatError } from '@goodboy/ui';
import type { AppStore } from '../../../store/store';
import type { VoiceListenNote } from '../../../store/slices/voice/state';
import { voiceListenStop } from '../commands/voiceListenStop';

type Params = {
  readonly getState: () => AppStore;
  readonly note: VoiceListenNote | null;
};

export const stopListening = ({ getState, note }: Params): void => {
  const live = getState().voiceListening;
  if (live === null) {
    return;
  }
  getState().voiceListenEnd({ note });
  if (live.listenId === null) {
    return;
  }
  void voiceListenStop({ windowLabel: live.windowLabel, listenId: live.listenId }).catch(
    (error: unknown) => console.warn(`voice listen stop failed: ${formatError(error)}`),
  );
};
