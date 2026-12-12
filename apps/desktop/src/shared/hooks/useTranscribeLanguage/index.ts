import { useEffect } from 'react';
import { useAppStore } from '../../../store';
import { READ_FAILED } from '../../../store/slices/notifications/errorRecovery';
import { transcribeLanguageOf } from '../../lib/transcribeLanguageOf';
import {
  SETTING_TRANSCRIBE_LANGUAGE,
  type TranscribeLanguage,
} from '../../lib/transcribeLanguageSetting';

export const useTranscribeLanguage = (): TranscribeLanguage => {
  const raw = useAppStore((state) => state.settings[SETTING_TRANSCRIBE_LANGUAGE]);
  const loadSetting = useAppStore((state) => state.loadSetting);
  const reportError = useAppStore((state) => state.reportError);

  useEffect(() => {
    if (raw !== undefined) {
      return;
    }
    loadSetting(SETTING_TRANSCRIBE_LANGUAGE).catch((error: unknown) => {
      void reportError({
        title: "Couldn't read the transcription language",
        error,
        recovery: READ_FAILED,
        severity: 'warning',
      });
    });
  }, [raw, loadSetting, reportError]);

  return transcribeLanguageOf({ raw });
};
