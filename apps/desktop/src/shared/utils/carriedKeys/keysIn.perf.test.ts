// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { keysIn } from './keysIn';

describe('keysIn', () => {
  it.each(['-----BEGIN PRIVATE KEY-----', 'token', 'token:', 'key**__', 'bearer ', 'key=....!'])(
    'reads a long text made of %s in little time',
    (part) => {
      const started = performance.now();
      keysIn({ text: part.repeat(20_000) });

      expect(performance.now() - started).toBeLessThan(2_000);
    },
  );
});
