import { useEffect } from 'react';
import { useShowToast } from '../../../../shared/components/Toast/useShowToast';
import { useWindowTargets } from '../../../../shared/hooks/useWindowTargets';
import { ATTENTION_HANDLED_EVENT } from '../../attentionHandledEvent';
import { attentionTargetChannel } from '../../attentionTargetChannel';
import { landAttentionTarget } from '../../landAttentionTarget';

export const useAttentionTargets = (): void => {
  const showToast = useShowToast();
  useWindowTargets({
    channel: attentionTargetChannel,
    land: landAttentionTarget,
    failedTitle: "Couldn't open this notification",
  });

  useEffect(() => {
    const onHandled = (): void => showToast({ kind: 'info', message: 'Already handled' });
    globalThis.addEventListener(ATTENTION_HANDLED_EVENT, onHandled);
    return () => globalThis.removeEventListener(ATTENTION_HANDLED_EVENT, onHandled);
  }, [showToast]);
};
