import { useCallback, useState } from 'react';
import { formatError } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { threadMountIdOf } from '../../../../store/slices/review-source/threadMountIdOf';
import { noteThreadId } from '../../../resolve/notes/noteThread';
import { startFixes } from '../../../resolve/startFixes';
import type { DiffComments } from '../../components/DiffView/types';

type Params = {
  readonly sessionId: SessionId;
};

type StartErrors = Readonly<Record<string, string>>;

type FixNow = {
  readonly fixNow: DiffComments['onSubmit'];
  readonly startErrors: StartErrors;
};

const NO_ERRORS: StartErrors = {};

export const useFixNow = ({ sessionId }: Params): FixNow => {
  const [startErrors, setStartErrors] = useState<StartErrors>(NO_ERRORS);
  const fixNow = useCallback<DiffComments['onSubmit']>(
    async (filePath, anchor, body) => {
      const { getState } = useAppStore;
      const before = new Set((getState().diffComments[sessionId] ?? []).map((note) => note.id));
      await getState().addDiffComment(sessionId, filePath, body, anchor ?? undefined);
      const note = (getState().diffComments[sessionId] ?? []).find(
        (candidate) =>
          !before.has(candidate.id) && candidate.filePath === filePath && candidate.body === body,
      );
      if (note === undefined) {
        return;
      }
      const threadId = noteThreadId({ noteId: note.id });
      try {
        await startFixes({
          getState,
          sessionId,
          mountId: threadMountIdOf({ state: getState(), sessionId, threadId }),
          threadIds: [threadId],
        });
      } catch (error) {
        const reason = `The comment is saved, but the fix didn't start. ${formatError(error)}`;
        setStartErrors((current) => ({ ...current, [note.id]: reason }));
      }
    },
    [sessionId],
  );
  return { fixNow, startErrors };
};
