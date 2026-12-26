import { CHECK_STATE } from '../../../../../store/slices/notifications/errorRecovery';
import { useState } from 'react';
import { Undo2 } from '@goodboy/ui/icons';
import { Button, ConfirmPopover, ICON_SIZE, Notice } from '@goodboy/ui';
import type { MountId, SessionId, WorktreeStatus } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { worktreeAbortRebase } from '../../../../worktree/worktree';
import { useRebaseAgent } from '../../../hooks/useRebaseAgent';
import { ensure, worktreeStatusKey } from '../../../../../store/runtime/worktreeStatuses/cache';

import { rebaseStoppedBody } from './rebaseStoppedBody';
import { NAMES } from '../../../../../shared/utils/names';
import { actionButtonLookOf } from '../../../../actions/actionButtonLookOf';

type Props = {
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly worktreePath: string;
  readonly baseBranch: string | null;
  readonly status: WorktreeStatus | null;
  readonly onOpenTerminal: () => void;
};

export const RebaseStoppedNotice = ({
  sessionId,
  mountId,
  worktreePath,
  baseBranch,
  status,
  onOpenTerminal,
}: Props) => {
  const reportError = useAppStore((state) => state.reportError);
  const [isConfirming, setIsConfirming] = useState(false);
  const [isAborted, setIsAborted] = useState(false);
  const [isAborting, setIsAborting] = useState(false);
  const rebase = useRebaseAgent({
    sessionId,
    mountId,
    status,
    onError: (message) =>
      void reportError({
        recovery: CHECK_STATE,
        title: "Couldn't start the agent",
        error: message,
        sessionId,
      }),
  });

  const isAgentShown = rebase.isRunning && !rebase.isStarting;
  if (status === null || status.inProgress !== 'rebase' || isAgentShown || isAborted) {
    return null;
  }

  const abort = async () => {
    if (rebase.isStarting || isAborting) {
      return;
    }
    setIsAborting(true);
    try {
      await worktreeAbortRebase({ worktreePath });
    } finally {
      setIsAborting(false);
    }
    setIsAborted(true);
    setIsConfirming(false);
    await ensure({
      key: worktreeStatusKey({ worktreePath, baseBranch: baseBranch ?? undefined }),
      worktreePath,
      baseBranch: baseBranch ?? undefined,
      maxAgeMs: 0,
    });
    setIsAborted(false);
  };

  return (
    <Notice
      tone="warning"
      placement="row"
      role="status"
      title="Rebase stopped"
      body={rebaseStoppedBody({ status })}
      actions={
        <>
          <Button
            size="sm"
            variant="secondary"
            disabled={(!rebase.canResume && !rebase.isStarting) || isAborting}
            isBusy={rebase.isStarting}
            onClick={() => void rebase.resume({ mountId })}
          >
            {NAMES.fixPushWithAgent}
          </Button>
          <Button size="sm" variant="ghost" onClick={onOpenTerminal}>
            Open in Terminal
          </Button>
          <ConfirmPopover
            role="danger"
            icon={<Undo2 size={ICON_SIZE.row} aria-hidden />}
            title="Abort the rebase?"
            description="The branch returns to its state before the rebase. Conflict fixes are lost."
            confirmLabel="Abort rebase"
            isOpen={isConfirming && !rebase.isStarting}
            onConfirm={abort}
            onCancel={() => setIsConfirming(false)}
            trigger={() => (
              <Button
                size="sm"
                {...actionButtonLookOf({ verb: 'abort rebase', variant: 'ghost' })}
                disabled={rebase.isStarting || isAborting}
                onClick={() => setIsConfirming(true)}
              >
                Abort rebase
              </Button>
            )}
          />
        </>
      }
    />
  );
};
