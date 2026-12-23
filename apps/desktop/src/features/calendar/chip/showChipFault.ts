import { formatError } from '@goodboy/ui';
import { useCallChipTranscribeStore } from './callChipTranscribeStore';
import type { FaultRetry } from './callChipTranscribeTypes';
import type { ChipCall } from './callChipTypes';

type Params = {
  readonly title: string;
  readonly error: unknown;
  readonly retry: FaultRetry | null;
  readonly call: ChipCall | null;
};

export const showChipFault = ({ title, error, retry, call }: Params): void => {
  useCallChipTranscribeStore.setState({
    intent: { kind: 'fault', title, reason: formatError(error), retry, call },
  });
};
