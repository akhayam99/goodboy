import { useMemo } from 'react';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { CHECK_STATE, NOTHING_CHANGED } from '../../../../store/slices/notifications/errorRecovery';
import { useShowToast } from '../../../../shared/components/Toast/useShowToast';
import { NAMES } from '../../../../shared/utils/names';
import { useFixNow } from '../useFixNow';
import { useNoteFixes } from '../useNoteFixes';
import type { NoteFix } from '../../lib/noteFixes';
import type { DiffComments, DiffThread } from '../../components/DiffView/types';

type Params = {
  readonly sessionId: SessionId;
};

type ThreadParams = {
  readonly fix: NoteFix;
  readonly error: string | null;
  readonly sessionId: SessionId;
};

const NOT_COMMITTED = 'Applied, not committed';

const threadOf = ({ fix, error, sessionId }: ThreadParams): DiffThread => {
  const { note } = fix;
  const isDone = fix.isClosed || fix.group === 'done';
  return {
    id: note.id,
    filePath: note.filePath,
    anchor: note.anchor ?? null,
    body: note.body,
    tone: fix.tone,
    author: 'You',
    isAgent: false,
    source: 'note',
    host: null,
    createdAt: note.createdAt,
    statusLabel:
      fix.work !== null ? '' : fix.landing === 'files' ? NOT_COMMITTED : (fix.word ?? ''),
    isResolved: isDone,
    fixTarget: { sessionId, threadId: fix.threadId },
    hasResult: fix.hasResult,
    waiting: fix.waiting,
    work: fix.work,
    error,
    canEdit: !isDone && fix.work === null && !fix.hasResult,
    canDelete: fix.work === null,
    canRestore: true,
    canReopen: fix.canReopen,
    canUndo: fix.landing !== null,
  };
};

export const useDiffNotes = ({ sessionId }: Params): DiffComments => {
  const fixes = useNoteFixes({ sessionId });
  const addDiffComment = useAppStore((s) => s.addDiffComment);
  const reopenDiffComment = useAppStore((s) => s.reopenDiffComment);
  const editDiffComment = useAppStore((s) => s.editDiffComment);
  const deleteDiffComment = useAppStore((s) => s.deleteDiffComment);
  const restoreDiffComment = useAppStore((s) => s.restoreDiffComment);
  const undoAppliedFix = useAppStore((s) => s.undoAppliedFix);
  const reportError = useAppStore((s) => s.reportError);
  const { fixNow, startErrors } = useFixNow({ sessionId });
  const showToast = useShowToast();

  return useMemo<DiffComments>(() => {
    return {
      threads: fixes.map((fix) =>
        threadOf({
          fix,
          sessionId,
          error:
            fix.state === null || fix.state === 'new' ? (startErrors[fix.note.id] ?? null) : null,
        }),
      ),
      submitLabel: NAMES.addComment,
      composerLabel: 'Comment',
      allowFileLevel: true,
      onSubmit: (filePath, anchor, body) =>
        addDiffComment(sessionId, filePath, body, anchor ?? undefined),
      onFixNow: fixNow,
      onReopen: (id) =>
        void reopenDiffComment(sessionId, id).catch((error: unknown) =>
          reportError({
            recovery: NOTHING_CHANGED,
            title: "Couldn't reopen the comment",
            error,
            sessionId,
          }),
        ),
      onUndoFix: undoAppliedFix,
      onEdit: (id, body) => editDiffComment(sessionId, id, body),
      onDelete: (id) => {
        const note = fixes.find((fix) => fix.note.id === id)?.note;
        void deleteDiffComment(sessionId, id).then(
          () => {
            if (note === undefined) {
              return;
            }
            useAppStore.getState().undoable({
              showToast,
              title: 'Comment deleted',
              message: note.body,
              undo: async () => {
                await restoreDiffComment({ note });
              },
            });
          },
          (error: unknown) =>
            reportError({
              recovery: CHECK_STATE,
              title: "Couldn't delete the comment",
              error,
              sessionId,
            }),
        );
      },
    };
  }, [
    addDiffComment,
    fixNow,
    startErrors,
    deleteDiffComment,
    editDiffComment,
    fixes,
    reopenDiffComment,
    reportError,
    restoreDiffComment,
    sessionId,
    showToast,
    undoAppliedFix,
  ]);
};
