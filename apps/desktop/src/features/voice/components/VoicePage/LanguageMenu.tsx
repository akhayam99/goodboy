import { Listbox, type ListboxOption } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import type { VoiceLanguageChoice } from '../../../../store/slices/voice/state';
import { NAMES } from '../../../../shared/utils/names';
import { languageNameOf } from '../../languageNameOf';

const CHOICES: ReadonlyArray<VoiceLanguageChoice> = ['auto', 'en', 'it', 'es', 'fr', 'de'];

export const LanguageMenu = () => {
  const choice = useAppStore((state) => state.voiceLanguage.choice);
  const detected = useAppStore((state) => state.voiceLanguage.detected);
  const detectedName = languageNameOf({ code: detected });
  const choiceName = languageNameOf({ code: choice }) ?? 'Auto';
  const shown =
    choice === 'auto' && detectedName !== null ? `${choiceName} · ${detectedName}` : choiceName;
  const options: ReadonlyArray<ListboxOption<VoiceLanguageChoice>> = CHOICES.map((code) => ({
    value: code,
    label: languageNameOf({ code }) ?? code,
    ...(code === 'auto' && detectedName !== null ? { meta: `Last heard ${detectedName}` } : {}),
  }));
  return (
    <Listbox
      size="sm"
      trigger="quiet"
      value={choice}
      valueLabel={shown}
      options={options}
      ariaLabel={NAMES.speechLanguage}
      align="end"
      onChange={(code) => {
        void useAppStore.getState().setVoiceLanguage({ choice: code });
      }}
    />
  );
};
