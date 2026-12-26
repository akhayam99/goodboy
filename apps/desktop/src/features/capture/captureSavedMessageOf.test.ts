// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { captureSavedMessageOf } from './captureSavedMessageOf';
import { noteEntryOf } from './testing/noteEntryOf';

const NOW = new Date(2026, 10, 27, 10, 31, 0).getTime();

describe('captureSavedMessageOf', () => {
  it('says where a note went, whatever its old kind, with its text under it', () => {
    for (const kind of ['todo', 'note'] as const) {
      expect(
        captureSavedMessageOf({
          entry: noteEntryOf({ id: 'line', kind, text: 'Merge ledger-core' }),
          now: NOW,
        }),
      ).toEqual({ title: 'Saved in Notes', message: 'Merge ledger-core' });
    }
  });

  it('gives a reminder its day and its hour', () => {
    const titleAt = (dueAt: number): string =>
      captureSavedMessageOf({ entry: noteEntryOf({ id: 'line', dueAt }), now: NOW }).title;

    expect(titleAt(new Date(2026, 10, 27, 17).getTime())).toBe('Reminds you today at 17:00');
    expect(titleAt(new Date(2026, 11, 1, 9).getTime())).toBe('Reminds you on Tuesday at 09:00');
  });
});
