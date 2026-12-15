import { OverflowMenu, type MenuEntry } from '@goodboy/ui';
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
  const entries: ReadonlyArray<MenuEntry> = CHOICES.map((code) => ({
    kind: 'item',
    key: code,
    label: languageNameOf({ code }) ?? code,
    hint: code === 'auto' && detectedName !== null ? `last ${detectedName}` : null,
    isActive: code === choice,
    onSelect: () => {
      void useAppStore.getState().setVoiceLanguage({ choice: code });
    },
  }));
  return (
    <OverflowMenu
      entries={entries}
      label={NAMES.speechLanguage}
      size="control"
      trigger={<span className="text-ui">{shown}</span>}
    />
  );
};
