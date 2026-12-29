import { describe, expect, it } from 'vitest';
import { ownTextOfRows } from './ownTextOfRows';

describe('ownTextOfRows', () => {
  it('joins the words the person wrote and leaves the rest out', () => {
    expect(
      ownTextOfRows({
        rows: [
          { payload: { kind: 'user', text: 'Fix ledger-core', facts: {} } },
          { payload: { kind: 'user', text: 'ACME-12 Open a PR', ownText: '', facts: {} } },
          {
            payload: {
              kind: 'user',
              text: 'Open a PR\nIn Italian',
              ownText: 'In Italian',
              facts: {},
            },
          },
          { payload: { kind: 'refusal', runId: 'run-1', text: 'Open a PR' } },
        ],
      }),
    ).toBe('Fix ledger-core\n\nIn Italian');
  });
});
