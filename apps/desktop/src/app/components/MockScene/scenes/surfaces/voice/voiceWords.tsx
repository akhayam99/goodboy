import type { ComponentType } from 'react';
import { VoiceWordsScene } from './VoiceWordsScene';
import { WordHintScene } from './WordHintScene';

const LONG_WORD = 'HarborlineCascadiaNorthwindAcmeLedgerCor';

export const VOICE_WORDS_SCENES = {
  'voice-words-empty': () => <VoiceWordsScene seed="empty" theme="light" />,
  'voice-words-empty-dark': () => <VoiceWordsScene seed="empty" theme="dark" />,
  'voice-words-one': () => <VoiceWordsScene seed="one" theme="light" />,
  'voice-words-one-dark': () => <VoiceWordsScene seed="one" theme="dark" />,
  'voice-words-many': () => <VoiceWordsScene seed="many" theme="light" />,
  'voice-words-many-dark': () => <VoiceWordsScene seed="many" theme="dark" />,
  'voice-words-long': () => <VoiceWordsScene seed="long" theme="light" />,
  'voice-words-long-dark': () => <VoiceWordsScene seed="long" theme="dark" />,
  'word-hint-area': () => <WordHintScene field="area" theme="light" />,
  'word-hint-area-dark': () => <WordHintScene field="area" theme="dark" />,
  'word-hint-line': () => <WordHintScene field="line" theme="light" />,
  'word-hint-line-dark': () => <WordHintScene field="line" theme="dark" />,
  'word-hint-long': () => <WordHintScene field="line" theme="light" word={LONG_WORD} />,
  'word-hint-long-dark': () => <WordHintScene field="line" theme="dark" word={LONG_WORD} />,
} satisfies Readonly<Record<string, ComponentType>>;
