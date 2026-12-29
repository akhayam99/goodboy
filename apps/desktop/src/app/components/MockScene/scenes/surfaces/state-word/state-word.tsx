import type { ComponentType } from 'react';
import { BoardShellScene } from '../../BoardShellScene';
import { stateWordSeed } from './stateWordSeed';

const REPLY = stateWordSeed({ kind: 'reply' });
const REPLIES = stateWordSeed({ kind: 'replies' });
const QUESTION = stateWordSeed({ kind: 'question' });
const CHECKS = stateWordSeed({ kind: 'checks' });

export const STATE_WORD_SCENES = {
  'state-word-reply': () => <BoardShellScene afterSeed={REPLY} isSessionOpen />,
  'state-word-replies': () => <BoardShellScene afterSeed={REPLIES} isSessionOpen />,
  'state-word-question': () => <BoardShellScene afterSeed={QUESTION} isSessionOpen />,
  'state-word-checks': () => <BoardShellScene afterSeed={CHECKS} isSessionOpen />,
} satisfies Readonly<Record<string, ComponentType>>;
