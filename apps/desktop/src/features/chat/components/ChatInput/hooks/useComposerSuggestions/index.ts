import type { ReactNode } from 'react';
import type { Session, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../../store';
import { useFollowToast } from '../../../../../../shared/hooks/useFollowToast';
import { agentPlace } from '../../../../../../store/slices/navigation/place';
import type { PendingAttachment } from '../../../../../attachments/pendingAttachment';
import type { SendWith } from '../useComposerSend';
import type { useRightSizeNudge } from '../useRightSizeNudge';
import { useSuggestionCards } from '../useSuggestionCards';
import type { useTurnRouting } from '../../../../../../shared/hooks/useTurnRouting';

type Params = {
  readonly session: Session;
  readonly setValue: (next: string) => void;
  readonly setAttachments: (next: ReadonlyArray<PendingAttachment>) => void;
  readonly routing: ReturnType<typeof useTurnRouting>;
  readonly rightSize: ReturnType<typeof useRightSizeNudge>;
  readonly sendWith: SendWith;
};

export const useComposerSuggestions = ({
  session,
  setValue,
  setAttachments,
  routing,
  rightSize,
  sendWith,
}: Params): { readonly key: string; readonly node: ReactNode }[] => {
  const sessionNudge = useAppStore((s) => s.sessionNudges[session.id] ?? null);
  const dismissSessionNudge = useAppStore((s) => s.dismissSessionNudge);
  const acceptSessionNudgeHandoff = useAppStore((s) => s.acceptSessionNudgeHandoff);
  const followAgent = useFollowToast();

  const onUseSuggested = async () => {
    const pending = rightSize.rightSizePending;
    if (pending === null) {
      return;
    }
    const suggested = rightSize.rightSizeSuggestion?.model ?? null;
    rightSize.setRightSizePending(null);
    rightSize.setRightSizeDismissed(true);
    setValue('');
    setAttachments([]);
    if (suggested !== null) {
      routing.setSelectedModel(suggested);
    }
    await rightSize.recordRightSizeOutcome({ outcome: 'accepted' });
    await sendWith({
      content: pending.content,
      atts: pending.attachments,
      modelOverrideId: suggested,
    });
  };

  const onKeepCurrent = async () => {
    const pending = rightSize.rightSizePending;
    if (pending === null) {
      return;
    }
    rightSize.setRightSizePending(null);
    rightSize.setRightSizeDismissed(true);
    setValue('');
    setAttachments([]);
    await rightSize.recordRightSizeOutcome({ outcome: 'overridden' });
    await sendWith({
      content: pending.content,
      atts: pending.attachments,
      modelOverrideId: null,
    });
  };

  const onChangeModel = async () => {
    rightSize.setRightSizePending(null);
    rightSize.setRightSizeDismissed(true);
    await rightSize.recordRightSizeOutcome({ outcome: 'dismissed' });
  };

  const onAcceptHandoff = async (targetSessionId: SessionId) => {
    const agentId = await acceptSessionNudgeHandoff({ sessionId: targetSessionId });
    if (agentId !== null) {
      followAgent({
        title: 'Agent started',
        target: { place: agentPlace({ sessionId: targetSessionId, agentId }) },
        startKey: agentId,
      });
    }
  };

  return useSuggestionCards({
    session,
    sessionNudge,
    rightSizePending: rightSize.rightSizePending,
    rightSizeSuggestion: rightSize.rightSizeSuggestion,
    effectiveModel: routing.effectiveModelId,
    onUseSuggested,
    onKeepCurrent,
    onChangeModel,
    dismissSessionNudge,
    acceptSessionNudgeHandoff: onAcceptHandoff,
  });
};
