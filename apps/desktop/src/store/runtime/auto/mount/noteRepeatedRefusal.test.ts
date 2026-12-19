import { describe, expect, it } from 'vitest';
import { noteRepeatedRefusal } from './noteRepeatedRefusal';

const TEXT = 'That role has no shell.';

const refusal = (code: string, action = 'delegate') => ({ kind: 'refusal', action, code });

const noteOf = (
  payloads: ReadonlyArray<unknown>,
  code = 'same_brief_relaunch',
  action = 'delegate',
) => noteRepeatedRefusal({ payloads, action, code, text: TEXT });

describe('a refusal that repeats', () => {
  it('is not a repeat the first time', () => {
    expect(noteOf([])).toBe(TEXT);
  });

  it('asks the user when the last refusal had the same action and code', () => {
    const text = noteOf([refusal('same_brief_relaunch')]);

    expect(text.startsWith(`${TEXT}\n`)).toBe(true);
    expect(text).toContain('End this turn with a question to the user');
  });

  it('is not a repeat for another code or another action', () => {
    expect(noteOf([refusal('same_brief_relaunch')], 'crew_too_big')).toBe(TEXT);
    expect(noteOf([refusal('same_brief_relaunch', 'plan')])).toBe(TEXT);
  });

  it('compares only with the last refusal', () => {
    expect(noteOf([refusal('same_brief_relaunch'), refusal('crew_too_big')])).toBe(TEXT);
  });

  it('reads a payload that is not an object as no refusal', () => {
    expect(noteOf([null, 'text'])).toBe(TEXT);
  });
});
