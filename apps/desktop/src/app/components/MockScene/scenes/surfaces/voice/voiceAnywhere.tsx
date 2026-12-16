import type { ComponentType } from 'react';
import { BoardShellScene } from '../../BoardShellScene';
import { installVoiceAnywhere } from './voiceAnywhereSeed';

const seedListening = (): void => installVoiceAnywhere({ variant: 'listening' });
const seedConfirm = (): void => installVoiceAnywhere({ variant: 'confirm' });
const seedResult = (): void => installVoiceAnywhere({ variant: 'result' });
const seedFailed = (): void => installVoiceAnywhere({ variant: 'failed' });

export const VOICE_ANYWHERE_SCENES = {
  'voice-anywhere-listening': () => <BoardShellScene afterSeed={seedListening} />,
  'voice-anywhere-confirm': () => <BoardShellScene afterSeed={seedConfirm} />,
  'voice-anywhere-result': () => <BoardShellScene afterSeed={seedResult} />,
  'voice-anywhere-failed': () => <BoardShellScene afterSeed={seedFailed} />,
} satisfies Readonly<Record<string, ComponentType>>;
