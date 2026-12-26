import type { ResolveQueueItemWithThread, SessionId } from '@goodboy/types';
import { noteThreadId } from '../../../../../features/resolve/notes/noteThread';
import { createResolveThread } from '../../../../../store/slices/resolve/createResolveThread';
import { newQueueItem } from '../../../../../store/slices/resolve/newQueueItem';

type Params = {
  readonly sessionId: SessionId;
  readonly noteId: string;
};

export const demoNoteEntry = ({ sessionId, noteId }: Params): ResolveQueueItemWithThread => {
  const threadId = noteThreadId({ noteId });
  const thread = createResolveThread({
    sessionId,
    threadId,
    projectId: null,
    diffCommentId: noteId,
    generation: 0,
    reopenedFromThreadId: null,
  });
  return {
    item: newQueueItem({ sessionId, threadId, candidateRevision: thread.revision }),
    thread,
  };
};
