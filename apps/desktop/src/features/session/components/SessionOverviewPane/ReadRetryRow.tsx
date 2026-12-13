import { Button } from '@goodboy/ui';
import type { MountId, SessionId } from '@goodboy/types';
import type { RetryMountReadParams } from '../../../../shared/lib/mountReadOf';
import { useAppStore } from '../../../../store';
import { actionButtonLookOf } from '../../../actions/actionButtonLookOf';

type Props = {
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly onRetry: (params: RetryMountReadParams) => void;
};

export const READ_RETRY_VERB = 'Read the branch again';

export const ReadRetryRow = ({ sessionId, mountId, onRetry }: Props) => {
  const branch = useAppStore(
    (state) =>
      (state.sessionProjectMounts[sessionId] ?? []).find((mount) => mount.mountId === mountId)
        ?.branch ?? '',
  );
  const look = actionButtonLookOf({ verb: READ_RETRY_VERB, variant: 'quiet' });
  return (
    <div
      data-read-retry={mountId}
      className="flex min-h-8 min-w-0 items-center gap-tight px-2 text-meta text-muted-foreground"
    >
      <span className="min-w-0 flex-1 truncate">
        {branch === ''
          ? "Couldn't read the pull request state"
          : `Couldn't read the pull request state of ${branch}`}
      </span>
      <Button
        size="sm"
        variant={look.variant}
        intent={look.intent}
        className="shrink-0"
        onClick={() => onRetry({ mountId })}
      >
        {READ_RETRY_VERB}
      </Button>
    </div>
  );
};
