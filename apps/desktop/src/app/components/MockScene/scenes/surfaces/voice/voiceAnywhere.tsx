import type { ComponentType } from 'react';
import { BoardShellScene } from '../../BoardShellScene';
import { installVoiceAnywhere } from './voiceAnywhereSeed';

export const VOICE_ANYWHERE_SCENES = {
  'voice-anywhere-listening': () => <BoardShellScene afterSeed={installVoiceAnywhere} />,
} satisfies Readonly<Record<string, ComponentType>>;
