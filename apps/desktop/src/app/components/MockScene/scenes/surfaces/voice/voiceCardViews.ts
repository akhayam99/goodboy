import type { CardView } from '../../../../../../features/voice/cardViewOf';

export const VOICE_CARD_VIEWS = {
  listening: { kind: 'listening' },
  live: { kind: 'live', said: 'merge the payments-api', pendingWords: 'branch into main' },
  working: { kind: 'working', said: 'merge the payments-api branch into main' },
  question: {
    kind: 'question',
    source: 'plan',
    id: 'scene-turn',
    stepIndex: 0,
    sentence: 'Two branches match payments-api. Which one?',
    options: ['payments-api / ledger-sync', 'payments-api / retry-queue'],
  },
  confirm: {
    kind: 'confirm',
    id: 'scene-turn',
    stepIndex: 0,
    sentence: 'Merge payments-api into main?',
    verb: 'Merge',
  },
  done: {
    kind: 'done',
    id: 'scene-turn',
    line: 'Filtered board by payments-api',
    canUndo: true,
  },
  answer: {
    kind: 'answer',
    id: 'scene-turn',
    markdown: 'Two sessions wait on you: Harborline checkout and Northwind export.',
  },
  failed: {
    kind: 'failed',
    id: 'scene-turn',
    reason: 'Claude and Codex took too long to answer.',
    retry: 'turn',
  },
  unheard: { kind: 'unheard', id: 'scene-turn', line: 'I did not catch that. Say it again.' },
  notice: {
    kind: 'notice',
    id: 'blocked',
    line: 'macOS is blocking the microphone for Goodboy.',
    action: 'openSettings',
  },
} as const satisfies Readonly<Record<string, CardView>>;
