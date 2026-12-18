import type { ComponentType } from 'react';
import { ThemedScene } from '../../u37/ThemedScene';
import { VoiceScene } from './VoiceScene';

export const VOICE_SCENES = {
  'voice-idle': () => <VoiceScene variant="idle" />,
  'voice-listening': () => <VoiceScene variant="listening" />,
  'voice-listening-glyphs': () => <VoiceScene variant="glyphs" />,
  'voice-understood': () => <VoiceScene variant="understood" />,
  'voice-clarify': () => <VoiceScene variant="clarify" />,
  'voice-confirm': () => <VoiceScene variant="confirm" />,
  'voice-running': () => <VoiceScene variant="running" />,
  'voice-done': () => <VoiceScene variant="done" />,
  'voice-undone': () => <VoiceScene variant="undone" />,
  'voice-failed': () => <VoiceScene variant="failed" />,
  'voice-history': () => <VoiceScene variant="history" />,
  'voice-blocked': () => <VoiceScene variant="blocked" />,
  'voice-downloading': () => <VoiceScene variant="downloading" />,
  'voice-language': () => <VoiceScene variant="language" />,
  'voice-typed': () => <VoiceScene variant="typed" />,
  'voice-topics': () => <VoiceScene variant="topics" />,
  'voice-topics-light': () => (
    <ThemedScene theme="light">
      <VoiceScene variant="topics" />
    </ThemedScene>
  ),
  'voice-confirm-light': () => (
    <ThemedScene theme="light">
      <VoiceScene variant="confirm" />
    </ThemedScene>
  ),
} satisfies Readonly<Record<string, ComponentType>>;
