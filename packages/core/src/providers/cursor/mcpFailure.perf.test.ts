import { describe, expect, it } from 'vitest';
import { mcpFailureOf } from './mcpFailure';

const FILLER = 'a'.repeat(200_000);

describe('mcpFailureOf stays linear', () => {
  it.each([
    ['a long token before the phrase', `${FILLER} needs authentication`],
    ['a long run of spaces after the refusal prefix', `Tool rejected:${' '.repeat(200_000)}x`],
    ['many rule openers', `${'Mcp('.repeat(40_000)}${FILLER}`],
    ['a long run of spaces after a tool name key', `"toolName"${' '.repeat(200_000)}x`],
    ['a long token after the denial words', `rejected by ${FILLER}`],
  ])('on %s', (_label, text) => {
    const started = performance.now();
    mcpFailureOf({ text });
    expect(performance.now() - started).toBeLessThan(200);
  });
});
