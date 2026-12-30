import { describe, expect, it } from 'vitest';
import { noCallGuardOf } from './noCallGuardOf';

describe('noCallGuardOf', () => {
  it('says nothing to an agent that can call', () => {
    expect(noCallGuardOf({ canCall: true, isWindows: true })).toBe('');
  });

  it.each([
    ['Windows', true, '`goodboy query`'],
    ['a Mac', false, '`"$GOODBOY_BIN" query`'],
  ] as const)('names the call as %s writes it', (_name, isWindows, call) => {
    expect(noCallGuardOf({ canCall: false, isWindows })).toContain(`${call} gets no answer`);
  });
});
