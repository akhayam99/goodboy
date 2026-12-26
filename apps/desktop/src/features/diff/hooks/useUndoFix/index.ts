import { useState } from 'react';
import { formatError } from '@goodboy/ui';
import type { DiffComments, DiffThread } from '../../components/DiffView/types';

type Params = {
  readonly thread: DiffThread;
  readonly comments: DiffComments;
};

export type UndoFix = {
  readonly undo: (() => void) | null;
  readonly isUndoing: boolean;
  readonly error: string | null;
};

export const useUndoFix = ({ thread, comments }: Params): UndoFix => {
  const [isUndoing, setIsUndoing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { onUndoFix } = comments;
  const { fixTarget } = thread;
  if (
    thread.canUndo !== true ||
    comments.isReadOnly === true ||
    onUndoFix === undefined ||
    fixTarget === undefined
  ) {
    return { undo: null, isUndoing: false, error };
  }
  const undo = (): void => {
    if (isUndoing) {
      return;
    }
    setIsUndoing(true);
    setError(null);
    onUndoFix(fixTarget)
      .catch((reason: unknown) => setError(formatError(reason)))
      .finally(() => setIsUndoing(false));
  };
  return { undo, isUndoing, error };
};
