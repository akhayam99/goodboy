import { noteIdOfThread } from '../../../../../features/resolve/notes/noteThread';

type Params = {
  readonly threadIds: ReadonlyArray<string>;
};

const NOTE_FIX_NOTICE = 'In the app, an agent starts on it at once.';

export const refuseNoteFix = ({ threadIds }: Params): void => {
  if (threadIds.some((threadId) => noteIdOfThread({ threadId }) !== null)) {
    throw new Error(NOTE_FIX_NOTICE);
  }
};
