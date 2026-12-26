import { useState } from 'react';
import { formatError } from '@goodboy/ui';
import { writerInError } from '../../../../store/slices/folder-writes/writerInError';
import type { FolderWriter } from '../../../../store/slices/folder-writes/folderWriter';
import type { DiffComments, DiffThread } from '../../components/DiffView/types';

type Params = {
  readonly thread: DiffThread;
  readonly comments: DiffComments;
};

export type UndoFix = {
  readonly undo: (() => void) | null;
  readonly isUndoing: boolean;
  readonly error: string | null;
  readonly writer: FolderWriter | null;
  readonly forget: () => void;
};

export const useUndoFix = ({ thread, comments }: Params): UndoFix => {
  const [isUndoing, setIsUndoing] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);
  const error = failure === null ? null : formatError(failure);
  const writer = writerInError({ error: failure });
  const forget = (): void => setFailure(null);
  const { onUndoFix } = comments;
  const { fixTarget } = thread;
  if (
    thread.canUndo !== true ||
    comments.isReadOnly === true ||
    onUndoFix === undefined ||
    fixTarget === undefined
  ) {
    return { undo: null, isUndoing: false, error, writer, forget };
  }
  const undo = (): void => {
    if (isUndoing) {
      return;
    }
    setIsUndoing(true);
    setFailure(null);
    onUndoFix(fixTarget)
      .catch((reason: unknown) => setFailure(reason))
      .finally(() => setIsUndoing(false));
  };
  return { undo, isUndoing, error, writer, forget };
};
