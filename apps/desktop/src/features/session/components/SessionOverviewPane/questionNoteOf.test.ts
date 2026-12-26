// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { questionNoteOf } from './questionNoteOf';

describe('questionNoteOf', () => {
  it('says who asks, since when, and what waits', () => {
    expect(
      questionNoteOf({
        asker: 'Implementer',
        age: '14m ago',
        project: 'payments-api',
        isBlocking: true,
      }),
    ).toBe('Implementer asks, 14m ago. The work in payments-api waits for this.');
  });

  it('says nothing waits for a question that blocks nobody', () => {
    expect(
      questionNoteOf({ asker: null, age: '2h ago', project: 'ledger-core', isBlocking: false }),
    ).toBe('An agent asks, 2h ago');
  });

  it('names no project it does not know', () => {
    expect(questionNoteOf({ asker: 'Planner', age: '', project: null, isBlocking: true })).toBe(
      'Planner asks. The work waits for this.',
    );
  });
});
