import type { TranscribeAction } from './callChipTranscribeTypes';
import type { ChipAction } from './callChipTypes';

type Params = {
  readonly action: ChipAction;
};

export const transcribeActionOf = ({ action }: Params): TranscribeAction | null => {
  if (
    action.kind === 'transcribe' ||
    action.kind === 'model-retry' ||
    action.kind === 'model-cancel' ||
    action.kind === 'close-saved' ||
    action.kind === 'recorder' ||
    action.kind === 'stop-and-delete' ||
    action.kind === 'open-meeting' ||
    action.kind === 'open-settings'
  ) {
    return action;
  }
  return null;
};
