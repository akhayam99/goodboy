import { describe, expect, it } from 'vitest';
import { captureDraftOf } from './captureDraftOf';
import { parseCapture } from './parse/parseCapture';

const NOW = new Date(2026, 11, 2, 11, 20, 40, 500).getTime();
const TEXT = 'Merge ledger-core in 2 hours';

describe('captureDraftOf', () => {
  it('strikes the date words for a reminder', () => {
    const parsed = parseCapture({ text: TEXT, now: NOW });
    const draft = captureDraftOf({ parsed, kindOverride: null, now: NOW });
    expect(draft.kind).toBe('reminder');
    expect(draft.text).toBe('Merge ledger-core');
    expect(draft.struck).toEqual(['in 2 hours']);
  });

  it.each(['note', 'todo'] as const)(
    'keeps the whole text when the type is changed to %s',
    (kind) => {
      const parsed = parseCapture({ text: TEXT, now: NOW });
      const draft = captureDraftOf({ parsed, kindOverride: kind, now: NOW });
      expect(draft.kind).toBe(kind);
      expect(draft.text).toBe(TEXT);
      expect(draft.struck).toEqual([]);
      expect(draft.dueAt).toBeNull();
    },
  );
});
