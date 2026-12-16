import { useCallback } from 'react';
import { useAppStore } from '../../../../store';
import { useShowToast } from '../../../../shared/components/Toast/useShowToast';
import { useCopyText } from '../../../../shared/hooks/useCopyText';
import { retryUnloadedPhrase } from '../../retryUnloadedPhrase';

type RetryParams = {
  readonly heardId: string;
};

export const useRetryUnloadedPhrase = (): ((params: RetryParams) => void) => {
  const showToast = useShowToast();
  const copyText = useCopyText();
  return useCallback(
    ({ heardId }: RetryParams) =>
      void retryUnloadedPhrase({
        heardId,
        getState: useAppStore.getState,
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
