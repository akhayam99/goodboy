import { ActionSlotSkeleton, IconButton } from '@goodboy/ui';
import { OctagonX } from '@goodboy/ui/icons';
import { SendStopControl } from '../../../../../shared/components/SendStopControl';
import type { ConversationStop } from '../../../../../shared/types/conversationStop';
import { NAMES } from '../../../../../shared/utils/names';

type Props = {
  readonly isTurnRead: boolean;
  readonly isRunning: boolean;
  readonly canSend: boolean;
  readonly isDenying?: boolean;
  readonly sendDisabledTitle?: string;
  readonly stop: ConversationStop | null;
  readonly isStopArmed: boolean;
  readonly onSend: () => void;
};

const QUEUES = 'Send. It waits for this reply';

export const SendControl = ({
  isTurnRead,
  isRunning,
  canSend,
  isDenying = false,
  sendDisabledTitle,
  stop,
  isStopArmed,
  onSend,
}: Props) => {
  if (!isTurnRead) {
    return <ActionSlotSkeleton gateKey="composer-send" size="sm" words="one" />;
  }
  if (stop !== null && !canSend) {
    return (
      <>
        {isStopArmed ? (
          <span role="status" className="min-w-0 truncate text-meta text-muted-foreground">
            {NAMES.escAgainToStop}
          </span>
        ) : null}
        {stop.phase === 'stalled' ? (
          <IconButton icon={OctagonX} label={NAMES.forceStop} onClick={stop.stop} tone="danger" />
        ) : (
          <SendStopControl
            canSend={false}
            stop={{
              isStopping: stop.phase === 'stopping',
              label: stop.label,
              onStop: stop.stop,
            }}
            onSend={onSend}
          />
        )}
      </>
    );
  }
  return (
    <SendStopControl
      canSend={canSend}
      disabledReason={sendDisabledTitle}
      {...(isDenying && { label: NAMES.sendAndDeny })}
      {...(isRunning && { hint: QUEUES })}
      onSend={onSend}
    />
  );
};
