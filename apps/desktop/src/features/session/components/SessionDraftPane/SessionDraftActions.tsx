import { CHECK_STATE } from '../../../../store/slices/notifications/errorRecovery';
import { useState } from 'react';
import { Button, ICON_SIZE, Tooltip } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { ResetDraftButton } from './ResetDraftButton';

type Props = {
  readonly workspaceId: WorkspaceId;
};

const START_BLANK_HINT = 'Create the session now. Set the goal and the rest on its Overview.';

export const SessionDraftActions = ({ workspaceId }: Props) => {
  const startBlankSession = useAppStore((state) => state.startBlankSession);
  const reportError = useAppStore((state) => state.reportError);
  const [isStarting, setIsStarting] = useState(false);

  const startBlank = async () => {
    if (isStarting) {
      return;
    }
    setIsStarting(true);
    try {
      await startBlankSession({ workspaceId });
    } catch (error) {
      setIsStarting(false);
      void reportError({
        recovery: CHECK_STATE,
        severity: 'error',
        title: "Couldn't create the session",
        error,
      });
    }
  };

  return (
    <div className="flex min-w-0 items-center gap-tight">
      <ResetDraftButton workspaceId={workspaceId} />
      <Tooltip content={START_BLANK_HINT}>
        <Button
          variant="secondary"
          size="sm"
          isBusy={isStarting}
          busyLabel="Creating the session"
          onClick={() => void startBlank()}
          className="gap-2"
        >
          <CONCEPT_ICONS.goal size={ICON_SIZE.row} aria-hidden />
          Start blank
        </Button>
      </Tooltip>
    </div>
  );
};
