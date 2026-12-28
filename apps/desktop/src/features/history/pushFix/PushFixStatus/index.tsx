import type { MountId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import type { PushContinuation } from '../../../../store/slices/history/types';
import { usePushFix } from '../../../../shared/hooks/usePushFix';
import { PushFixStatusLine } from '../PushFixStatusLine';

type Props = {
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly onSettled?: PushContinuation['resume'];
};

export const PushFixStatus = ({ sessionId, mountId, onSettled }: Props) => {
  const state = usePushFix({ sessionId, mountId, ...(onSettled !== undefined && { onSettled }) });
  if (state.kind === 'none') {
    return null;
  }
  return (
    <div className="flex min-w-0 flex-col rounded-lg bg-subtle p-default">
      <PushFixStatusLine
        sessionId={sessionId}
        state={state}
        isPushNamed
        onDismiss={() => useAppStore.getState().dismissPushFixOutcome({ mountId })}
      />
    </div>
  );
};
