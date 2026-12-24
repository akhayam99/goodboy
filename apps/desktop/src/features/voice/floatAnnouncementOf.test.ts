import { describe, expect, it } from 'vitest';
import type { CardView } from './cardViewOf';
import { floatAnnouncementOf } from './floatAnnouncementOf';

const NONE = { kind: 'none' } as const;

describe('the one announcement', () => {
  it.each<readonly [CardView, string]>([
    [{ kind: 'listening' }, 'Listening'],
    [{ kind: 'live', said: 'merge the', pendingWords: 'branch' }, 'Listening'],
    [{ kind: 'working', said: 'merge the branch' }, 'Working'],
    [
      {
        kind: 'question',
        source: 'plan',
        id: 'turn-one',
        stepIndex: 0,
        sentence: 'Which branch?',
        options: ['ledger-core'],
      },
      'Which branch?',
    ],
    [
      {
        kind: 'confirm',
        id: 'turn-one',
        stepIndex: 0,
        sentence: 'Merge payments-api?',
        verb: 'Merge',
      },
      'Merge payments-api?',
    ],
    [{ kind: 'done', id: 'turn-one', line: 'Opened the board', canUndo: true }, 'Opened the board'],
    [{ kind: 'answer', id: 'turn-one', markdown: 'Two need you.' }, 'Two need you.'],
    [{ kind: 'failed', id: 'turn-one', reason: 'No mic.', retry: null }, 'No mic.'],
    [{ kind: 'unheard', id: 'turn-one', line: 'I did not catch that.' }, 'I did not catch that.'],
    [{ kind: 'notice', id: 'one', line: 'Stopped listening.', action: null }, 'Stopped listening.'],
  ])('says the card %#', (card, text) => {
    expect(floatAnnouncementOf({ view: { kind: 'none' }, card })).toBe(text);
  });

  it('keeps the pill words when no card shows', () => {
    expect(floatAnnouncementOf({ view: { kind: 'working', said: 'merge' }, card: NONE })).toBe(
      'Working',
    );
  });

  it('says nothing with nothing to say', () => {
    expect(floatAnnouncementOf({ view: { kind: 'none' }, card: NONE })).toBe('');
  });
});
