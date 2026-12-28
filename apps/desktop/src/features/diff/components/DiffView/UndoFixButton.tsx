import { Button } from '@goodboy/ui';
import { useUndoFix } from '../../hooks/useUndoFix';
import { StopWriterButton } from '../../../../shared/components/StopWriterButton';
import type { DiffComments, DiffThread } from './types';

type Props = {
  readonly thread: DiffThread;
  readonly comments: DiffComments;
};

export const UndoFixButton = ({ thread, comments }: Props) => {
  const { undo, isUndoing, folderWait, error, writer, forget } = useUndoFix({ thread, comments });
  return (
    <>
      {undo === null ? null : (
        <Button
          size="xs"
          variant="ghost"
          data-thread-verb="undo"
          isBusy={isUndoing}
          disabled={folderWait !== null}
          onClick={undo}
        >
          Undo
        </Button>
      )}
      {folderWait === null ? null : (
        <p role="status" className="min-w-0 wrap-anywhere text-meta text-muted-foreground">
          {folderWait}
        </p>
      )}
      {error === null || folderWait !== null ? null : (
        <p role="alert" className="w-full text-meta text-foreground">
          {error}
        </p>
      )}
      {writer === null || folderWait !== null ? null : (
        <StopWriterButton writer={writer} onStopped={forget} />
      )}
    </>
  );
};
