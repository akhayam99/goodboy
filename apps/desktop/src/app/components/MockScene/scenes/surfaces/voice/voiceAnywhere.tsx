import type { ComponentType } from 'react';
import { BoardShellScene } from '../../BoardShellScene';
import { installVoiceAnywhere } from './voiceAnywhereSeed';

const seedListening = (): void => installVoiceAnywhere({ variant: 'listening' });
const seedConfirm = (): void => installVoiceAnywhere({ variant: 'confirm' });
const seedResult = (): void => installVoiceAnywhere({ variant: 'result' });
const seedFailed = (): void => installVoiceAnywhere({ variant: 'failed' });
const seedChoice = (): void => installVoiceAnywhere({ variant: 'choice' });

export const VOICE_ANYWHERE_SCENES = {
  'voice-anywhere-listening': () => <BoardShellScene afterSeed={seedListening} />,
  'assistant-peek-confirm': () => <BoardShellScene afterSeed={seedConfirm} />,
  'assistant-peek-done': () => <BoardShellScene afterSeed={seedResult} />,
  'assistant-peek-failed': () => <BoardShellScene afterSeed={seedFailed} />,
  'assistant-peek-choice': () => <BoardShellScene afterSeed={seedChoice} />,
} satisfies Readonly<Record<string, ComponentType>>;
