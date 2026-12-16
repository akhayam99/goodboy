import { useEffect } from 'react';
import { isTauriRuntime } from '../../../../shared/lib/isTauriRuntime';
import { useAppStore } from '../../../../store';
import { CHECK_STATE } from '../../../../store/slices/notifications/errorRecovery';
import { transcribeCommands } from '../../../../shared/speechModel/transcribeCommands';
import { useTranscribeLanguage } from '../../../../shared/hooks/useTranscribeLanguage';

export const useApplyTranscribeLanguage = (): void => {
  const language = useTranscribeLanguage();
  const reportError = useAppStore((state) => state.reportError);

  useEffect(() => {
    if (!isTauriRuntime()) {
      return;
    }
    transcribeCommands.setLanguage({ language }).catch((error: unknown) => {
      void reportError({
        title: "Couldn't set the transcription language",
        error,
        recovery: CHECK_STATE,
        severity: 'warning',
      });
    });
  }, [language, reportError]);
};
