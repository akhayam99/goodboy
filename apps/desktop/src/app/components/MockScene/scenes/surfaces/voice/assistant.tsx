import type { ComponentType } from 'react';
import { BoardShellScene } from '../../BoardShellScene';
import { installAssistantScene } from './assistantSeed';

const seedEmpty = (): void => installAssistantScene({ variant: 'empty' });
const seedWorking = (): void => installAssistantScene({ variant: 'working' });
const seedConfirm = (): void => installAssistantScene({ variant: 'confirm' });
const seedChoice = (): void => installAssistantScene({ variant: 'choice' });
const seedFailed = (): void => installAssistantScene({ variant: 'failed' });
const seedFailover = (): void => installAssistantScene({ variant: 'failover' });
const seedInterrupted = (): void => installAssistantScene({ variant: 'interrupted' });
const seedAnswer = (): void => installAssistantScene({ variant: 'answer' });

export const ASSISTANT_SCENES = {
  'assistant-empty': () => <BoardShellScene afterSeed={seedEmpty} />,
  'assistant-working': () => <BoardShellScene afterSeed={seedWorking} />,
  'assistant-confirm': () => <BoardShellScene afterSeed={seedConfirm} />,
  'assistant-choice': () => <BoardShellScene afterSeed={seedChoice} />,
  'assistant-failed': () => <BoardShellScene afterSeed={seedFailed} />,
  'assistant-failover': () => <BoardShellScene afterSeed={seedFailover} />,
  'assistant-interrupted': () => <BoardShellScene afterSeed={seedInterrupted} />,
  'assistant-answer': () => <BoardShellScene afterSeed={seedAnswer} />,
} satisfies Readonly<Record<string, ComponentType>>;
