import type { ComponentType } from 'react';
import { BoardShellScene } from '../../BoardShellScene';
import { AnswerScene } from './AnswerScene';
import { installAssistantScene } from './assistantSeed';

const seedEmpty = (): void => installAssistantScene({ variant: 'empty' });
const seedWorking = (): void => installAssistantScene({ variant: 'working' });
const seedConfirm = (): void => installAssistantScene({ variant: 'confirm' });
const seedChoice = (): void => installAssistantScene({ variant: 'choice' });
const seedFailed = (): void => installAssistantScene({ variant: 'failed' });
const seedThinking = (): void => installAssistantScene({ variant: 'thinking' });
const seedListening = (): void => installAssistantScene({ variant: 'listening' });
const seedPaused = (): void => installAssistantScene({ variant: 'listening-paused' });
const seedStopped = (): void => installAssistantScene({ variant: 'listening-stopped' });
const seedConversation = (): void => installAssistantScene({ variant: 'conversation' });
const seedAction = (): void => installAssistantScene({ variant: 'action' });

export const ASSISTANT_SCENES = {
  'assistant-empty': () => <BoardShellScene afterSeed={seedEmpty} />,
  'assistant-working': () => <BoardShellScene afterSeed={seedWorking} />,
  'assistant-confirm': () => <BoardShellScene afterSeed={seedConfirm} />,
  'assistant-choice': () => <BoardShellScene afterSeed={seedChoice} />,
  'assistant-failed': () => <BoardShellScene afterSeed={seedFailed} />,
  'assistant-failover': () => <AnswerScene variant="failover" />,
  'assistant-interrupted': () => <AnswerScene variant="interrupted" />,
  'assistant-answer': () => <AnswerScene variant="answer" />,
  'assistant-thinking': () => <BoardShellScene afterSeed={seedThinking} />,
  'assistant-action': () => <BoardShellScene afterSeed={seedAction} />,
  'assistant-conversation': () => <BoardShellScene afterSeed={seedConversation} />,
  'assistant-listening': () => <BoardShellScene afterSeed={seedListening} />,
  'assistant-listening-paused': () => <BoardShellScene afterSeed={seedPaused} />,
  'assistant-listening-stopped': () => <BoardShellScene afterSeed={seedStopped} />,
  'assistant-wide': () => <AnswerScene variant="wide" />,
} satisfies Readonly<Record<string, ComponentType>>;
