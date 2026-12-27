import type { DiffComment } from '@goodboy/types';
import { noteIdOfThread } from '../../../../../features/resolve/notes/noteThread';
import { STORY_REVIEW } from '../../scenes/story/storyContent';

type Params = {
  readonly threadIds: ReadonlyArray<string>;
  readonly notes: ReadonlyArray<DiffComment>;
};

const NOTE_FIX_NOTICE = 'In the app, an agent starts on it at once.';

export const refuseNoteFix = ({ threadIds, notes }: Params): void => {
  const isOutsideStory = threadIds.some((threadId) => {
    const noteId = noteIdOfThread({ threadId });
    return (
      noteId !== null && notes.find((note) => note.id === noteId)?.body !== STORY_REVIEW.comment
    );
  });
  if (isOutsideStory) {
    throw new Error(NOTE_FIX_NOTICE);
  }
};
