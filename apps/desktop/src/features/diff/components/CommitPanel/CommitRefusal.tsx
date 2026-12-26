import type { MountId, SessionId } from '@goodboy/types';
import { Button } from '@goodboy/ui';
import { useState } from 'react';
import { PushFailureBlock } from '../../../../shared/components/PushFailureBlock';
import { NAMES } from '../../../../shared/utils/names';
import { useAppStore } from '../../../../store';
import { NOTHING_CHANGED } from '../../../../store/slices/notifications/errorRecovery';

type Props = {
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly output: string;
};

export const CommitRefusal = ({ sessionId, mountId, output }: Props) => {
  const fixCommitWithAgent = useAppStore((s) => s.fixCommitWithAgent);
  const reportError = useAppStore((s) => s.reportError);
  const [isStarting, setIsStarting] = useState(false);
  const start = (): void => {
    setIsStarting(true);
    fixCommitWithAgent({ sessionId, mountId, output })
      .catch((error: unknown) =>
        reportError({
          recovery: NOTHING_CHANGED,
          title: "Couldn't start the agent",
          error,
          sessionId,
        }),
      )
      .finally(() => setIsStarting(false));
  };
  return (
    <div role="alert" className="flex min-w-0 flex-col gap-tight text-meta">
      <p className="text-danger">Git refused the commit. Nothing was committed.</p>
      <PushFailureBlock output={output} />
      <div className="flex min-w-0">
        <Button size="sm" variant="secondary" isBusy={isStarting} onClick={start}>
          {NAMES.fixPushWithAgent}
        </Button>
      </div>
    </div>
  );
};
