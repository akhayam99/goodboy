import { describe, expect, it } from 'vitest';
import { AUTO_LEAD_EXCHANGES, AUTO_USER_ASK_CHARS } from './limits';
import { userAsksBlockOf } from './userAsksBlockOf';

describe('the list of what the user asked', () => {
  it('keeps every ask, past the exchange window, oldest first', () => {
    const asks = Array.from({ length: AUTO_LEAD_EXCHANGES + 4 }, (_, index) => `Ask ${index + 1}`);
    const block = userAsksBlockOf({ asks });
    for (const ask of asks) {
      expect(block).toContain(ask);
    }
    expect(block.indexOf('1. Ask 1')).toBeLessThan(block.indexOf('7. Ask 7'));
  });

  it('clips a long ask to one line', () => {
    const block = userAsksBlockOf({
      asks: [`Push everything\n${'x'.repeat(AUTO_USER_ASK_CHARS * 2)}`],
    });
    expect(block.split('\n')).toHaveLength(2);
    expect(block).toContain('...');
  });

  it('writes nothing when the user asked nothing yet', () => {
    expect(userAsksBlockOf({ asks: [] })).toBe('');
    expect(userAsksBlockOf({ asks: ['   '] })).toBe('');
  });
});
