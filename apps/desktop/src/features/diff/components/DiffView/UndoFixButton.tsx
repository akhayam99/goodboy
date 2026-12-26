import { Button } from '@goodboy/ui';
import { useUndoFix } from '../../hooks/useUndoFix';
import { StopWriterButton } from '../../../../shared/components/StopWriterButton';
import type { DiffComments, DiffThread } from './types';

type Props = {
  readonly thread: DiffThread;
  readonly comments: DiffComments;
};

export const UndoFixButton = ({ thread, comments }: Props) => {
  const { undo, isUndoing, error, writer, forget } = useUndoFix({ thread, comments });
  return (
    <>
      {undo === null ? null : (
        <Button size="xs" variant="ghost" data-thread-verb="undo" isBusy={isUndoing} onClick={undo}>
          Undo
        </Button>
      )}
      {error === null ? null : (
        <p role="alert" className="w-full text-meta text-foreground">
          {error}
        </p>
      )}
      {writer === null ? null : <StopWriterButton writer={writer} onStopped={forget} />}
    </>
  );
};
