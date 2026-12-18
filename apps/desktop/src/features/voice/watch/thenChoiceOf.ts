import type { VoiceWatchThen } from '@goodboy/types';

type Params = {
  readonly thenStep: VoiceWatchThen | null;
};

export const thenChoiceOf = ({ thenStep }: Params): 'merge' | 'open' | null => {
  if (thenStep === null) {
    return null;
  }
  return thenStep.commandId === 'pullRequest.merge' ? 'merge' : 'open';
};
