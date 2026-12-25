import { formatBytes } from '../../../shared/utils/formatBytes';
import type { ReplyVoice } from './replyTypes';

type Params = Pick<ReplyVoice, 'model'> & {
  readonly neededBytes: number;
};

export const replyFailureTextOf = ({ model, neededBytes }: Params): string => {
  switch (model.failure) {
    case 'low-disk':
      return `Not enough free space for the voice (${formatBytes({ bytes: neededBytes })}). Free some space, then retry.`;
    case 'network':
      return "Couldn't download the voice. Check your connection, then retry.";
    case 'missing':
      return "The voice isn't available to download right now. Retry later.";
    case 'checksum':
      return "The voice didn't pass its integrity check. Retry downloads it again.";
    case 'corrupt':
      return 'The voice is damaged. Retry downloads it again.';
    case 'disk':
      return "Couldn't save the voice. Check the free space, then retry.";
    case null:
      return model.message ?? "The voice isn't ready.";
    default: {
      const unreachable: never = model.failure;
      return unreachable;
    }
  }
};
