import { describe, expect, it } from 'vitest';
import { authReasonSentence } from './authReasonSentence';
import type { AuthReason } from './providers';

type Case = readonly [AuthReason, string];

const CASES: readonly Case[] = [
  [{ kind: 'timed_out', secs: 10 }, "The CLI didn't answer in 10 s"],
  [{ kind: 'spawn_failed', detail: 'permission denied' }, 'permission denied'],
  [{ kind: 'cli_said', detail: 'whatever new wording' }, 'whatever new wording'],
  [{ kind: 'exited_with_code', code: 2 }, 'The CLI exited with code 2'],
  [
    { kind: 'cli_too_old', version: '2.1.37', minimum: '2.1.41' },
    "Version 2.1.37 can't report sign in. Update to 2.1.41 or later",
  ],
  [
    { kind: 'cli_too_old', version: null, minimum: '2.1.41' },
    'The CLI version is unreadable. Update to 2.1.41 or later',
  ],
];

describe('authReasonSentence', () => {
  it.each(CASES)('writes %j as one sentence', (reason, sentence) => {
    expect(authReasonSentence({ reason })).toBe(sentence);
  });

  it('takes the seconds from the payload, never from a constant', () => {
    expect(authReasonSentence({ reason: { kind: 'timed_out', secs: 7 } })).toContain('7 s');
    expect(authReasonSentence({ reason: { kind: 'timed_out', secs: 7 } })).not.toContain('10');
  });
});
