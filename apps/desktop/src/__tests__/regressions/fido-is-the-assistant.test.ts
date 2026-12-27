// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { describeCopy, scanCopy } from './scanCopy';

const IN_CAPITALS = /\bFIDO2?\b/;

describe('Fido is the assistant, never a sign in key', () => {
  it('writes passkey where a site signs in with a key, and never the name in capitals', () => {
    const offenders = scanCopy()
      .filter((copy) => IN_CAPITALS.test(copy.text))
      .map((copy) => describeCopy({ copy }));

    expect(offenders).toEqual([]);
  });
});
