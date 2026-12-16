import { useCallback } from 'react';
import { Listbox, type ListboxOption } from '@goodboy/ui';
import { isTauriRuntime } from '../../../../../../shared/lib/isTauriRuntime';
import { useAppStore } from '../../../../../../store';
import { CHECK_STATE } from '../../../../../../store/slices/notifications/errorRecovery';
import { useTranscribeLanguage } from '../../../../../../shared/hooks/useTranscribeLanguage';
import { transcribeCommands } from '../../../../../../shared/speechModel/transcribeCommands';
import { transcribeLanguageOf } from '../../../../../../shared/lib/transcribeLanguageOf';
import {
  DEFAULT_TRANSCRIBE_LANGUAGE,
  SETTING_TRANSCRIBE_LANGUAGE,
  type TranscribeLanguage,
} from '../../../../../../shared/lib/transcribeLanguageSetting';
import { useSettingSave } from '../../../../hooks/useSettingSave';
import { settingRowKey } from '../../../../settingRowKey';
import {
  TRANSCRIPTION_LANGUAGE_HELP,
  TRANSCRIPTION_LANGUAGE_LABEL,
} from '../../../../transcriptionLanguageHelp';
import { SettingRow } from '../../SettingRow';

const LANGUAGE_OPTIONS: ReadonlyArray<ListboxOption<string>> = [
  { value: 'auto', label: 'Auto' },
  { value: 'it', label: 'Italian' },
  { value: 'en', label: 'English' },
  { value: 'es', label: 'Spanish' },
  { value: 'fr', label: 'French' },
  { value: 'de', label: 'German' },
];

type ValueParams = {
  readonly value: TranscribeLanguage;
};

const languageLabelOf = ({ value }: ValueParams): string =>
  LANGUAGE_OPTIONS.find((option) => option.value === value)?.label ?? value;

export const TranscriptionLanguageRow = () => {
  const saved = useTranscribeLanguage();
  const saveSetting = useAppStore((state) => state.saveSetting);
  const reportError = useAppStore((state) => state.reportError);

  const write = useCallback(
    async ({ value }: ValueParams) => {
      await transcribeCommands.setLanguage({ language: value });
      try {
        await saveSetting(SETTING_TRANSCRIBE_LANGUAGE, value);
      } catch (error) {
        try {
          await transcribeCommands.setLanguage({ language: saved });
        } catch (restoreError) {
          void reportError({
            title: "Couldn't put back the transcription language",
            error: restoreError,
            recovery: CHECK_STATE,
            severity: 'warning',
          });
        }
        throw error;
      }
    },
    [saveSetting, reportError, saved],
  );
  const language = useSettingSave({
    rowKey: settingRowKey({ workspaceId: null, row: 'transcribe-language' }),
    saved,
    write,
    display: languageLabelOf,
    failureTitle: "Couldn't save the transcription language",
  });

  if (!isTauriRuntime()) {
    return null;
  }

  return (
    <SettingRow
      label={TRANSCRIPTION_LANGUAGE_LABEL}
      rowKey="transcribe-language"
      help={TRANSCRIPTION_LANGUAGE_HELP}
      isChanged={language.value !== DEFAULT_TRANSCRIBE_LANGUAGE}
      onReset={() => void language.save({ value: DEFAULT_TRANSCRIBE_LANGUAGE })}
      save={language}
    >
      <Listbox
        size="sm"
        value={language.value}
        options={LANGUAGE_OPTIONS}
        onChange={(to) => void language.save({ value: transcribeLanguageOf({ raw: to }) })}
        ariaLabel={TRANSCRIPTION_LANGUAGE_LABEL}
      />
    </SettingRow>
  );
};
