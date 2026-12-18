import type { VoiceWatchThen } from '@goodboy/types';

type Params = {
  readonly thenStep: VoiceWatchThen | null;
};

export const thenTextOf = ({ thenStep }: Params): string => {
  if (thenStep === null) {
    return 'Tell you';
  }
  if (thenStep.commandId === 'pullRequest.merge') {
    return 'Ask you to merge it';
  }
  return 'Open it';
};
