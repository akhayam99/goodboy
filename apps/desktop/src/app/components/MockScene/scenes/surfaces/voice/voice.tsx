import type { ComponentType } from 'react';
import { VoiceScene } from './VoiceScene';

export const VOICE_SCENES = {
  'voice-idle': () => <VoiceScene variant="idle" />,
  'voice-listening': () => <VoiceScene variant="listening" />,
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
} satisfies Readonly<Record<string, ComponentType>>;
