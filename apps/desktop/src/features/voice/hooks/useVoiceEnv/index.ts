import { useMemo } from 'react';
import { useAppStore } from '../../../../store';
import { useShowToast } from '../../../../shared/components/Toast/useShowToast';
import { useCopyText } from '../../../../shared/hooks/useCopyText';
import type { ActionEnv } from '../../../actions/types';

export const useVoiceEnv = (): ActionEnv => {
  const showToast = useShowToast();
  const copyText = useCopyText();
  return useMemo(
    () => ({
      getState: useAppStore.getState,
      showToast,
      copyText,
      origin: 'palette',
      anchorKey: null,
      viewing: null,
      isOutcomeShown: false,
    }),
    [copyText, showToast],
  );
};
