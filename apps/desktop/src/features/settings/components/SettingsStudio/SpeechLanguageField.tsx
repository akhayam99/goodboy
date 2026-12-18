import { Listbox, type ListboxOption } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import type { VoiceLanguageChoice } from '../../../../store/slices/voice/state';
import { NAMES } from '../../../../shared/utils/names';
import { languageNameOf } from '../../../voice/languageNameOf';
import { SPEECH_LANGUAGE_HELP } from '../../speechLanguageHelp';
import { SettingRow } from './SettingRow';

const CHOICES: ReadonlyArray<VoiceLanguageChoice> = ['auto', 'en', 'it', 'es', 'fr', 'de'];

export const SpeechLanguageField = () => {
  const choice = useAppStore((state) => state.voiceLanguage.choice);
  const detected = useAppStore((state) => state.voiceLanguage.detected);
  const detectedName = languageNameOf({ code: detected });
  const options: ReadonlyArray<ListboxOption<VoiceLanguageChoice>> = CHOICES.map((code) => ({
    value: code,
    label: languageNameOf({ code }) ?? code,
    ...(code === 'auto' && detectedName !== null ? { meta: `Last heard ${detectedName}` } : {}),
  }));
  return (
    <SettingRow
      label={NAMES.speechLanguage}
      rowKey="speech-language"
      help={SPEECH_LANGUAGE_HELP}
      isChanged={choice !== 'auto'}
      onReset={() => void useAppStore.getState().setVoiceLanguage({ choice: 'auto' })}
    >
      <Listbox
        size="sm"
        value={choice}
        options={options}
        ariaLabel={NAMES.speechLanguage}
        onChange={(code) => {
          void useAppStore.getState().setVoiceLanguage({ choice: code });
        }}
      />
    </SettingRow>
  );
};
