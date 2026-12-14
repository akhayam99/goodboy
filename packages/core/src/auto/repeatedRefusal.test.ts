import { describe, expect, it } from 'vitest';
import {
  AUTO_REPEATED_REFUSAL_TEXT,
  isRepeatedRefusal,
  withRepeatedRefusalNote,
} from './repeatedRefusal';

const refusal = (code: string, action = 'delegate') => ({
  kind: 'refusal',
  runId: 'run-1',
  action,
  code,
  text: 'That role has no shell.',
});

describe('a refusal that repeats', () => {
  it('is not a repeat the first time', () => {
    expect(isRepeatedRefusal({ payloads: [], action: 'delegate', code: 'role_lacks_shell' })).toBe(
      false,
    );
  });

  it('is a repeat when the last refusal had the same action and code', () => {
    expect(
      isRepeatedRefusal({
        payloads: [refusal('role_lacks_shell')],
        action: 'delegate',
        code: 'role_lacks_shell',
      }),
    ).toBe(true);
  });

  it('is not a repeat for another code or another action', () => {
    expect(
      isRepeatedRefusal({
        payloads: [refusal('role_lacks_shell')],
        action: 'delegate',
        code: 'crew_too_big',
      }),
    ).toBe(false);
    expect(
      isRepeatedRefusal({
        payloads: [refusal('role_lacks_shell', 'plan')],
        action: 'delegate',
        code: 'role_lacks_shell',
      }),
    ).toBe(false);
  });

  it('compares only with the last refusal', () => {
    expect(
      isRepeatedRefusal({
        payloads: [refusal('role_lacks_shell'), refusal('crew_too_big')],
        action: 'delegate',
        code: 'role_lacks_shell',
      }),
    ).toBe(false);
  });

  it('never calls a mount note a repeat', () => {
    expect(
      isRepeatedRefusal({ payloads: [refusal('mounted')], action: 'delegate', code: 'mounted' }),
    ).toBe(false);
  });

  it('adds the question to the user after the refusal text', () => {
    const text = withRepeatedRefusalNote({ text: 'That role has no shell.' });
    expect(text.startsWith('That role has no shell.\n')).toBe(true);
    expect(text.endsWith(AUTO_REPEATED_REFUSAL_TEXT)).toBe(true);
    expect(AUTO_REPEATED_REFUSAL_TEXT).toContain('question to the user');
  });
});
