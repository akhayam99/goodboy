import { formatBytes } from '../../shared/utils/formatBytes';
import type { ModelFailureKind, ModelStatus } from '../../shared/speechModel/transcribeTypes';

export type ModelLineVariant = 'settings' | 'meeting';

export type ModelLineAction = 'retry' | 'cancel';

export type ModelLine = {
  readonly text: string;
  readonly tone: 'quiet' | 'problem';
  readonly action: ModelLineAction | null;
  readonly actionLabel: string | null;
  readonly percent: number | null;
};

type Params = {
  readonly status: ModelStatus | null;
  readonly variant: ModelLineVariant;
};

type StatusParams = {
  readonly status: ModelStatus;
};

type FailureParams = {
  readonly failure: ModelFailureKind;
  readonly status: ModelStatus;
};

const NOT_READY = "The speech model isn't ready.";

const percentOf = ({ status }: StatusParams): number =>
  status.sizeBytes === 0
    ? 0
    : Math.min(100, Math.floor((status.doneBytes * 100) / status.sizeBytes));

const failureTextOf = ({ failure, status }: FailureParams): string => {
  switch (failure) {
    case 'low-disk':
      return `Not enough free space for the speech model (${formatBytes({ bytes: status.sizeBytes })}). Free some space, then retry.`;
    case 'network':
      return "Couldn't download the speech model. Check your connection, then retry.";
    case 'missing':
      return "The speech model isn't available to download right now. Retry later.";
    case 'checksum':
      return "The speech model didn't pass its integrity check. Retry downloads it again.";
    case 'corrupt':
      return 'Speech engine stopped: the model is damaged. Retry downloads it again.';
    case 'disk':
      return "Couldn't save the speech model. Check the free space, then retry.";
    default: {
      const unreachable: never = failure;
      return unreachable;
    }
  }
};

export const modelStatusLineOf = ({ status, variant }: Params): ModelLine | null => {
  if (status === null) {
    return null;
  }
  if (status.state === 'downloading') {
    const total = formatBytes({ bytes: status.sizeBytes });
    const isSettings = variant === 'settings';
    return {
      text: `Downloading the speech model, ${percentOf({ status })}% of ${total}`,
      tone: 'quiet',
      action: isSettings ? 'cancel' : null,
      actionLabel: isSettings ? 'Cancel download' : null,
      percent: percentOf({ status }),
    };
  }
  if (status.state === 'failed') {
    return {
      text:
        status.failure === null
          ? (status.message ?? NOT_READY)
          : failureTextOf({ failure: status.failure, status }),
      tone: 'problem',
      action: 'retry',
      actionLabel: 'Retry download',
      percent: null,
    };
  }
  if (status.state === 'idle' && status.message !== null) {
    return {
      text: 'The speech model download was cancelled.',
      tone: 'quiet',
      action: 'retry',
      actionLabel: 'Start download',
      percent: null,
    };
  }
  return null;
};
