import type { ComponentType } from 'react';
import { BoardShellScene } from '../../BoardShellScene';
import { installVoiceAnswer } from './voiceAnswerSeed';

const seedStatus = (): void => installVoiceAnswer({ variant: 'status' });
const seedList = (): void => installVoiceAnswer({ variant: 'list' });
const seedChecks = (): void => installVoiceAnswer({ variant: 'checks' });
const seedStale = (): void => installVoiceAnswer({ variant: 'stale' });

export const VOICE_ANSWER_SCENES = {
  'voice-answer-status': () => <BoardShellScene afterSeed={seedStatus} />,
  'voice-answer-list': () => <BoardShellScene afterSeed={seedList} />,
  'voice-answer-checks': () => <BoardShellScene afterSeed={seedChecks} />,
  'voice-answer-stale': () => <BoardShellScene afterSeed={seedStale} />,
} satisfies Readonly<Record<string, ComponentType>>;
