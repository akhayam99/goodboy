import { untrustedBlock } from '@goodboy/core/untrustedBlock';
import { describe, expect, it } from 'vitest';
import { userTextOfRows } from './userTextOfRows';

const user = (text: string) => ({ payload: { kind: 'user', text, facts: {} } });

describe('userTextOfRows', () => {
  it('joins what the user wrote, in order', () => {
    expect(userTextOfRows({ rows: [user('Fix ledger-core'), user(' and notify-relay ')] })).toBe(
      'Fix ledger-core\n\nand notify-relay',
    );
  });

  it('keeps the words around the text of a task and nothing of the task', () => {
    const task = untrustedBlock({ source: 'the task ACME-12', text: 'Totals are wrong' });

    expect(userTextOfRows({ rows: [user(`Fix the rounding error\n\n${task}`)] })).toBe(
      'Fix the rounding error',
    );
    expect(userTextOfRows({ rows: [user(task)] })).toBe('');
  });

  it('ignores rows the user did not write', () => {
    expect(
      userTextOfRows({
        rows: [{ payload: { kind: 'refusal', runId: 'run-1', text: 'No' } }, user('')],
      }),
    ).toBe('');
  });
});
