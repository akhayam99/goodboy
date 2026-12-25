import type { ComponentType } from 'react';
import { VoiceCardHost } from '../../../../../../features/voice/components/VoiceCard/VoiceCardHost';
import { BoardShellScene } from '../../BoardShellScene';
import { installVoiceAnywhere } from './voiceAnywhereSeed';

export const VOICE_ANYWHERE_SCENES = {
  'voice-anywhere-listening': () => (
    <>
      <BoardShellScene afterSeed={installVoiceAnywhere} />
      <VoiceCardHost />
    </>
  ),
} satisfies Readonly<Record<string, ComponentType>>;
