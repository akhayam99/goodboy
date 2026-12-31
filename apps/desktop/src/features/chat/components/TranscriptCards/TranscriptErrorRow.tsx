import { Button, Notice, StatusDot, Tooltip } from '@goodboy/ui';
import {
  brandId,
  type AgentId,
  type MountId,
  type ProviderRunId,
  type SessionId,
} from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { CHECK_STATE } from '../../../../store/slices/notifications/errorRecovery';
import { selectOpenDrawer } from '../../../../store/slices/drawer/selectOpenDrawer';
import { formatErrorForHumans } from '../../formatErrorForHumans';
import { useLimitContinueWords } from '../../hooks/useLimitContinueWords';
import { useRunProvider } from '../../hooks/useRunProvider';
import { ChooseFolderAction } from '../ChooseFolderAction';
import { goneProjectIdOf } from '../ChooseFolderAction/goneProjectIdOf';
import { LimitContinueAction } from './LimitContinueAction';

type Props = {
  readonly message: string;
  readonly runId?: ProviderRunId | null;
  readonly sessionId?: SessionId | null;
  readonly agentId?: AgentId | null;
  readonly failedToolUseId?: string | null;
  readonly mountId?: string | null;
  readonly turn?: number | null;
  readonly onRetry?: () => void;
  readonly isRetrying?: boolean;
  readonly dockRunId?: ProviderRunId | null;
  readonly isRecordOnly?: boolean;
  readonly isReadOnly?: boolean;
};

export const TranscriptErrorRow = ({
  message,
  runId = null,
  sessionId = null,
  agentId = null,
  failedToolUseId = null,
  mountId = null,
  turn = null,
  onRetry,
  isRetrying = false,
  dockRunId = null,
  isRecordOnly = false,
  isReadOnly = false,
}: Props) => {
  const providerId = useRunProvider({ agentId, runId });
  const { body, detail } = formatErrorForHumans({ message, providerId });
  const continueWords = useLimitContinueWords({ runId });
  const hasLimitStop = useAppStore(
    (state) => runId !== null && state.limitStops[runId] !== undefined,
  );
  const openDrawer = useAppStore((state) => state.openDrawer);
  const isTranscriptOpen = useAppStore((state) => {
    const drawer = selectOpenDrawer(state);
    return drawer?.kind === 'transcript' && drawer.payload.agentId === agentId;
  });
  const isMountGone = useAppStore(
    (state) =>
      mountId !== null &&
      sessionId !== null &&
      (state.sessionMounts?.[sessionId] ?? []).some(
        (view) =>
          view.id === mountId && (view.diskState === 'missing' || view.diskState === 'removed'),
      ),
  );
  const isFolderGone = useAppStore((state) => goneProjectIdOf({ state, message }) !== null);
  const canViewTranscript = sessionId !== null && agentId !== null && !isTranscriptOpen;

  const reopenMount = () => {
    if (sessionId === null || mountId === null) {
      return;
    }
    const state = useAppStore.getState();
    void state
      .attachMount({ sessionId, mountId: brandId<MountId>({ value: mountId }) })
      .catch((error: unknown) =>
        state.reportError({
          recovery: CHECK_STATE,
          title: "Couldn't reopen the folder",
          error,
          sessionId,
        }),
      );
  };

  const viewTranscript = () => {
    if (sessionId === null || agentId === null) {
      return;
    }
    openDrawer({
      kind: 'transcript',
      sessionId,
      payload: {
        agentId,
        ...(failedToolUseId !== null && { toolUseId: failedToolUseId }),
        ...(failedToolUseId === null && turn !== null && { turn }),
      },
    });
  };

  if (!isReadOnly && isRecordOnly && (!hasLimitStop || runId === dockRunId)) {
    return (
      <Tooltip content={body}>
        <Button
          variant="quiet"
          size="xs"
          data-failed-here=""
          disabled={sessionId === null || agentId === null}
          onClick={viewTranscript}
        >
          <StatusDot tone="danger" size="sm" />
          Failed here
        </Button>
      </Tooltip>
    );
  }

  return (
    <Notice
      tone="danger"
      placement="transcript"
      title={hasLimitStop ? 'Stopped' : 'Failed'}
      body={continueWords ?? body}
      detail={detail}
      iconTestId="transcript-error-icon"
      actions={
        !isReadOnly &&
        (onRetry !== undefined ||
          hasLimitStop ||
          canViewTranscript ||
          isMountGone ||
          isFolderGone) && (
          <>
            <ChooseFolderAction message={message} size="sm" variant="secondary" />
            {onRetry !== undefined && (
              <Button
                size="sm"
                variant="secondary"
                onClick={onRetry}
                isBusy={isRetrying}
                busyLabel="Retrying"
              >
                Retry
              </Button>
            )}
            {isMountGone && (
              <Button size="sm" variant="secondary" onClick={reopenMount}>
                Reopen
              </Button>
            )}
            {runId !== null && <LimitContinueAction runId={runId} />}
            {canViewTranscript && (
              <Button size="sm" variant="quiet" onClick={viewTranscript}>
                Open transcript
              </Button>
            )}
          </>
        )
      }
    />
  );
};
