// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { commandNoteOf } from './commandNoteOf';

const command = 'pnpm replay';

describe('commandNoteOf', () => {
  it.each([
    [{ command, run_in_background: true }, 'Runs in the background.'],
    [{ command, timeout: 600_000 }, 'Runs with a timeout of 10m.'],
    [{ command, timeout: 500 }, 'Runs with a timeout of 500 ms.'],
    [
      { command, run_in_background: true, timeout: 90_000 },
      'Runs in the background, with a timeout of 1m 30s.',
    ],
    [{ command, run_in_background: false }, null],
    [{ command }, null],
  ])('words %j', (input, note) => {
    expect(commandNoteOf({ toolName: 'Bash', input })).toBe(note);
  });

  it('says nothing for another tool', () => {
    expect(commandNoteOf({ toolName: 'WebFetch', input: { timeout: 1000 } })).toBeNull();
  });
});
