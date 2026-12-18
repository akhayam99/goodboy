import type { ComponentType } from 'react';
import { BoardShellScene } from '../../BoardShellScene';
import { ThemedScene } from '../../u37/ThemedScene';
import { installVoiceAnswer } from './voiceAnswerSeed';

const seedStatus = (): void => installVoiceAnswer({ variant: 'status' });
const seedList = (): void => installVoiceAnswer({ variant: 'list' });
const seedChecks = (): void => installVoiceAnswer({ variant: 'checks' });
const seedStale = (): void => installVoiceAnswer({ variant: 'stale' });
const seedTracker = (): void => installVoiceAnswer({ variant: 'tracker' });

export const VOICE_ANSWER_SCENES = {
  'voice-answer-status': () => <BoardShellScene afterSeed={seedStatus} />,
  'assistant-peek-answer': () => <BoardShellScene afterSeed={seedStatus} />,
  'voice-answer-list': () => <BoardShellScene afterSeed={seedList} />,
  'voice-answer-checks': () => <BoardShellScene afterSeed={seedChecks} />,
  'voice-answer-stale': () => <BoardShellScene afterSeed={seedStale} />,
  'voice-answer-tracker': () => <BoardShellScene afterSeed={seedTracker} />,
  'voice-answer-status-light': () => (
    <ThemedScene theme="light">
      <BoardShellScene afterSeed={seedStatus} />
    </ThemedScene>
  ),
  'voice-answer-tracker-light': () => (
    <ThemedScene theme="light">
      <BoardShellScene afterSeed={seedTracker} />
    </ThemedScene>
  ),
} satisfies Readonly<Record<string, ComponentType>>;
