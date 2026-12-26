import { useState } from 'react';
import { Button, formatError } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { SquareCheck } from '@goodboy/ui/icons';
import { useToast } from '../../../../../shared/components/Toast';
import { useAppStore } from '../../../../../store';
import type { TrackerMove } from '../../../../../store/slices/tracker-moves/types';
import { moveTrackerAction } from '../../../../suggestions/moveTrackerAction';
import { LeftRow } from './LeftRow';

type Props = {
  readonly sessionId: SessionId;
  readonly move: TrackerMove;
};

export const TicketRow = ({ sessionId, move }: Props) => {
  const { showToast } = useToast();
  const moveTrackerItem = useAppStore((state) => state.moveTrackerItem);
  const undoTrackerMove = useAppStore((state) => state.undoTrackerMove);
  const reportError = useAppStore((state) => state.reportError);
  const [isMoving, setIsMoving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const action = moveTrackerAction({
    ...{ sessionId, move, moveTrackerItem, undoTrackerMove, reportError, showToast },
  });
  const run = (): void => {
    setIsMoving(true);
    setFailure(null);
    action
      .run()
      .catch((error: unknown) => setFailure(formatError(error)))
      .finally(() => setIsMoving(false));
  };
  return (
    <LeftRow
      icon={SquareCheck}
      title={`${move.identifier} is still ${move.fromName}`}
      detail={move.title}
      failure={failure}
    >
      <Button size="sm" variant="secondary" isBusy={isMoving} onClick={run}>
        {action.label}
      </Button>
    </LeftRow>
  );
};
