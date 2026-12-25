import { describe, expect, it } from 'vitest';
import { askQuestionOf } from './askQuestionOf';

const coveredOf = (text: string) => ({ index: 1, text, args: {}, seen: null });

describe('the question of a step that waits', () => {
  it('asks the act as a question', () => {
    expect(askQuestionOf({ pending: { text: 'Merge payments-api#318' } })).toBe(
      'Merge payments-api#318?',
    );
  });

  it('names every act that one yes covers', () => {
    expect(
      askQuestionOf({
        pending: { text: 'Merge payments-api#318', covers: [coveredOf('Merge ledger-core#57')] },
      }),
    ).toBe('Merge payments-api#318 and ledger-core#57?');
  });

  it('leaves a text that already ends a sentence', () => {
    expect(askQuestionOf({ pending: { text: 'Agents are running. Stop them first?' } })).toBe(
      'Agents are running. Stop them first?',
    );
    expect(askQuestionOf({ pending: { text: "Run the tests. It can't be undone." } })).toBe(
      "Run the tests. It can't be undone.",
    );
  });
});
