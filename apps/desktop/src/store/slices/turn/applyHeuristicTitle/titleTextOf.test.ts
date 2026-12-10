import { describe, expect, it } from 'vitest';
import { titleTextOf } from './titleTextOf';

describe('the text a first turn names its session from', () => {
  it('takes what the user typed', () => {
    expect(titleTextOf({ titleSource: 'Retry refunds', content: 'brief', taskTitle: 'Task' })).toBe(
      'Retry refunds',
    );
  });

  it('takes the linked task title when the user typed nothing', () => {
    expect(
      titleTextOf({ titleSource: '', content: 'brief', taskTitle: 'Webhook double credit' }),
    ).toBe('Webhook double credit');
  });

  it('takes the turn content when no title source is given', () => {
    expect(titleTextOf({ titleSource: undefined, content: 'brief', taskTitle: 'Task' })).toBe(
      'brief',
    );
  });
});
