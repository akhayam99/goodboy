import { formatError } from '@goodboy/ui';
import { useCallChipTranscribeStore } from './callChipTranscribeStore';
import type { FaultRetry } from './callChipTranscribeTypes';

type Params = {
  readonly title: string;
  readonly error: unknown;
  readonly retry: FaultRetry | null;
};

export const showChipFault = ({ title, error, retry }: Params): void => {
  useCallChipTranscribeStore.setState({
    intent: { kind: 'fault', title, reason: formatError(error), retry },
  });
};
