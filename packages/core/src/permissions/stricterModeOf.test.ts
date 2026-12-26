import { describe, expect, it } from 'vitest';
import { CLAUDE_PERMISSION_MODES, type ClaudePermissionMode } from '@goodboy/types';
import { stricterModeOf } from './stricterModeOf';

const FROM_STRICT_TO_LOOSE: ReadonlyArray<ClaudePermissionMode> = [
  'plan',
  'dontAsk',
  'default',
  'acceptEdits',
  'bypassPermissions',
];

const PAIRS = FROM_STRICT_TO_LOOSE.flatMap((strict, index) =>
  FROM_STRICT_TO_LOOSE.slice(index).map((loose) => ({ strict, loose })),
);

describe('stricterModeOf', () => {
  it('knows every mode', () => {
    expect([...FROM_STRICT_TO_LOOSE].sort()).toEqual([...CLAUDE_PERMISSION_MODES].sort());
  });

  it.each(PAIRS)('takes $strict over $loose, in either order', ({ strict, loose }) => {
    expect(stricterModeOf({ modes: [strict, loose] })).toBe(strict);
    expect(stricterModeOf({ modes: [loose, strict] })).toBe(strict);
  });

  it('takes the strictest of three', () => {
    expect(stricterModeOf({ modes: ['bypassPermissions', 'plan', 'acceptEdits'] })).toBe('plan');
  });
});
