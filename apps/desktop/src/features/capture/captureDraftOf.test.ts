import { describe, expect, it } from 'vitest';
import { captureDraftOf } from './captureDraftOf';
import { parseCapture } from './parse/parseCapture';

const NOW = new Date(2026, 11, 2, 11, 20, 40, 500).getTime();
const TEXT = 'Merge ledger-core in 2 hours';

describe('captureDraftOf', () => {
  it('takes the date words out of a reminder', () => {
    const parsed = parseCapture({ text: TEXT, now: NOW });

    expect(
      captureDraftOf({ parsed, due: { at: parsed.dueAt ?? 0, repeatRule: 'day@540' } }),
    ).toMatchObject({
      kind: 'reminder',
      text: 'Merge ledger-core',
      dueAt: parsed.dueAt,
      repeatRule: 'day@540',
      spans: [{ start: 18, end: 28 }],
    });
  });

  it('keeps the whole text when it is not a date', () => {
    const parsed = parseCapture({ text: TEXT, now: NOW });

    expect(captureDraftOf({ parsed, due: null })).toMatchObject({
      kind: 'todo',
      text: TEXT,
      dueAt: null,
      repeatRule: null,
      spans: [],
    });
  });
});
