import { CONCEPT_ICONS } from '../../../shared/components/conceptIcons';
import { useAppStore } from '../../../store';
import type { VoicePorts } from '../../commands/voicePorts';
import { ASSISTANT_NAME } from '../../voice/ASSISTANT_NAME';
import { openAssistantChat } from '../../voice/openAssistantChat';
import type { PhraseKind } from '../../voice/phraseKindOf';
import type { PaletteEntry } from '../types';

export const VOICE_PHRASE_KEY = 'voice:phrase';

const LABEL_PREFIX: Readonly<Record<PhraseKind, string>> = {
  do: 'Do it',
  ask: `Ask ${ASSISTANT_NAME}`,
};

type Params = {
  readonly phrase: string;
  readonly kind: PhraseKind;
  readonly ports: VoicePorts;
};

export const voicePhraseEntry = ({ phrase, kind, ports }: Params): PaletteEntry => {
  const text = phrase.trim();
  return {
    key: VOICE_PHRASE_KEY,
    label: `${LABEL_PREFIX[kind]}: ${text}`,
    kind: 'action',
    group: null,
    icon: CONCEPT_ICONS.voice,
    run: () => {
      openAssistantChat({ isWide: false });
      void useAppStore.getState().submitUtterance({
        text,
        language: null,
        source: 'typed',
        ports,
      });
    },
  };
};
