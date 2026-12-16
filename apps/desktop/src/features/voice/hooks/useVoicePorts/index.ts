import { useMemo } from 'react';
import type { VoicePorts } from '../../../commands/voicePorts';
import { useAppStore } from '../../../../store';
import { useShowToast } from '../../../../shared/components/Toast/useShowToast';
import { useCopyText } from '../../../../shared/hooks/useCopyText';
import { voicePortsOf } from '../../voicePortsOf';

export const useVoicePorts = (): VoicePorts => {
  const showToast = useShowToast();
  const copyText = useCopyText();
  return useMemo(
    () =>
      voicePortsOf({
        env: {
          getState: useAppStore.getState,
          showToast,
          copyText,
          origin: 'palette',
          anchorKey: null,
          viewing: null,
          isOutcomeShown: false,
        },
      }),
    [copyText, showToast],
  );
};
