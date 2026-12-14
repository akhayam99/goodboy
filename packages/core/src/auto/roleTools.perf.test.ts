import { describe, expect, it } from 'vitest';
import { commandNeedsOf } from './roleTools';

describe('commandNeedsOf', () => {
  it('scans a long hostile text in linear time', () => {
    const text = `${'no '.repeat(20_000)}x ${'git '.repeat(20_000)}`;
    const startedAt = Date.now();
    const found = commandNeedsOf({ text });
    expect(Date.now() - startedAt).toBeLessThan(1_000);
    expect(found[0]?.phrase).toBe('git git');
  });
});
