import { describe, expect, it } from 'vitest';
import { userTextOfRows } from './userTextOfRows';

const user = (text: string) => ({ payload: { kind: 'user', text, facts: {} } });

describe('userTextOfRows', () => {
  it('joins what the user wrote, in order', () => {
    expect(userTextOfRows({ rows: [user('Fix ledger-core'), user(' and notify-relay ')] })).toBe(
      'Fix ledger-core\n\nand notify-relay',
    );
  });

  it('ignores rows the user did not write', () => {
    expect(
      userTextOfRows({
        rows: [{ payload: { kind: 'refusal', runId: 'run-1', text: 'No' } }, user('')],
      }),
    ).toBe('');
  });
});
