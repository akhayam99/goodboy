import type { TeamThreadKey, WorkspaceId } from '@goodboy/types';
import { Button } from '@goodboy/ui';
import { usePressed } from '../../../../shared/hooks/usePressed';
import { useOpenInSlack } from '../../hooks/useOpenInSlack';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly thread: TeamThreadKey;
  readonly failure: string;
  readonly onRetry: () => Promise<void>;
};

export const TeamThreadProblem = ({ workspaceId, thread, failure, onRetry }: Props) => {
  const openInSlack = useOpenInSlack({ workspaceId, thread });
  const { pressedKey, press } = usePressed();
  return (
    <div role="status" className="flex min-w-0 flex-wrap items-center gap-tight">
      <span className="min-w-0 text-meta text-warning">
        {failure === 'not_found'
          ? 'Slack says this thread is gone'
          : "Slack didn't give this thread"}
      </span>
      <Button
        variant="quiet"
        size="xs"
        isBusy={pressedKey === 'retry'}
        busyLabel="Retrying"
        onClick={() => void press({ key: 'retry', task: onRetry })}
      >
        Retry
      </Button>
      <Button
        variant="quiet"
        size="xs"
        isBusy={pressedKey === 'open'}
        onClick={() => void press({ key: 'open', task: openInSlack })}
      >
        Open in Slack
      </Button>
    </div>
  );
};
