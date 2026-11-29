import { describe, expect, it } from 'vitest';
import { parseCapture } from './parseCapture';

const NOW = new Date(2026, 11, 2, 11, 20, 40, 500).getTime();
const BUDGET_MS = 500;
const LONG_LINE = `${'@a'.repeat(5000)} ${'. '.repeat(20000)} ${'tra '.repeat(20000)} domani`;

describe('parseCapture on a long line', () => {
  it('stays linear in the input', () => {
    parseCapture({ text: LONG_LINE, now: NOW });
    const start = performance.now();
    const result = parseCapture({ text: LONG_LINE, now: NOW });
    expect(performance.now() - start).toBeLessThan(BUDGET_MS);
    expect(result.kind).toBe('reminder');
  });
});
