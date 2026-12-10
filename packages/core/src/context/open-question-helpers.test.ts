import { describe, expect, it } from 'vitest';
import {
  openQuestionAnswerBodyOf,
  openQuestionAnswerLineOf,
  wrapOpenQuestionAnswers,
} from './open-question-helpers';

const ONE = wrapOpenQuestionAnswers(
  'Answers to open questions:\n\n- Q: Which export?\n  A: The ledger\none',
);

const TWO = wrapOpenQuestionAnswers(
  "Answers to open questions:\n\n- Q: Which export?\n  A: Ledger\n  Source: an agent answered this on the user's behalf. Treat it as the user's own answer.\n\n- Q: Retry?\n  A: Yes",
);

describe('answers to open questions as readable text', () => {
  it('reads as the answers on one line', () => {
    expect(openQuestionAnswerLineOf({ text: ONE })).toBe('Answer: The ledger one');
    expect(openQuestionAnswerLineOf({ text: TWO })).toBe('Answers: Ledger; Yes');
  });

  it('never shows the marker, also when no answer can be read', () => {
    expect(openQuestionAnswerLineOf({ text: '<<oq-answers>>\nsomething' })).toBe(
      'Answers to open questions',
    );
    expect(openQuestionAnswerBodyOf({ text: ONE })).not.toContain('oq-answers');
    expect(openQuestionAnswerBodyOf({ text: ONE })).toContain('Q: Which export?');
  });

  it('leaves any other message alone', () => {
    expect(openQuestionAnswerLineOf({ text: 'Round the totals' })).toBe('Round the totals');
    expect(openQuestionAnswerBodyOf({ text: 'Round the totals' })).toBe('Round the totals');
  });
});
