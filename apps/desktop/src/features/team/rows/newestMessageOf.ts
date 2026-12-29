import type { TeamThreadMessage, TeamThreadView } from './teamRowTypes';

type MessageParams = {
  readonly message: TeamThreadMessage;
};

type Params = {
  readonly thread: TeamThreadView;
  readonly isWanted: (params: MessageParams) => boolean;
};

export const newestMessageOf = ({ thread, isWanted }: Params): TeamThreadMessage | null => {
  for (let index = thread.messages.length - 1; index >= 0; index -= 1) {
    const message = thread.messages[index];
    if (message !== undefined && isWanted({ message })) {
      return message;
    }
  }
  return null;
};
