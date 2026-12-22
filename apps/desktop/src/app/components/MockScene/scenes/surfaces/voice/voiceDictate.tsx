import type { ComponentType } from 'react';
import { BoardShellScene } from '../../BoardShellScene';
import { installVoiceDictate } from './voiceDictateSeed';

export const VOICE_DICTATE_SCENES = {
  'voice-dictate': () => <BoardShellScene afterSeed={installVoiceDictate} />,
} satisfies Readonly<Record<string, ComponentType>>;
