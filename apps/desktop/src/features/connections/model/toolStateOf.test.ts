import { describe, expect, it } from 'vitest';
import type { IntegrationKeyCheck } from '../../../store/slices/integrations/state';
import { hasKeyProblemOf } from './hasKeyProblemOf';
import { toolStateOf } from './toolStateOf';

const NOW = new Date(2026, 11, 25, 9).getTime();

type ReadParams = {
  readonly keyCheck: IntegrationKeyCheck | null;
  readonly endsAt?: string | null;
};

const read = ({ keyCheck, endsAt = null }: ReadParams) =>
  toolStateOf({ isConnected: true, hasKey: true, keyCheck, endsAt, nowMs: NOW });

const works = { status: 'works', checkedAt: NOW } as const;
const refused = { status: 'refused', checkedAt: NOW } as const;

describe('toolStateOf', () => {
  it('counts a missing key as a key problem', () => {
    const toolState = read({ keyCheck: { status: 'missing', checkedAt: 1 } });
    expect(toolState.word).toBe('Key missing');
    expect(hasKeyProblemOf({ toolState })).toBe(true);
  });

  it('says the end of a token a week before, and nothing earlier', () => {
    expect(read({ keyCheck: works, endsAt: '2027-01-02' }).word).toBe('Works');
    expect(read({ keyCheck: works, endsAt: '2027-01-01' })).toMatchObject({
      word: 'Ends in 7 days',
      tone: 'warning',
    });
    expect(read({ keyCheck: works, endsAt: '2026-12-26' }).word).toBe('Ends tomorrow');
    expect(read({ keyCheck: works, endsAt: '2026-12-25' }).word).toBe('Ends today');
  });

  it('knows a near end before the first check of the day', () => {
    expect(read({ keyCheck: null, endsAt: '2026-12-27' }).word).toBe('Ends in 2 days');
    expect(read({ keyCheck: null, endsAt: '2026-12-20' }).word).toBe('Checking');
  });

  it('says that a token ended only when its day has passed', () => {
    expect(read({ keyCheck: refused, endsAt: '2026-12-24' }).word).toBe('Token ended yesterday');
    expect(read({ keyCheck: refused, endsAt: '2026-11-24' }).word).toBe('Token ended');
    expect(read({ keyCheck: refused, endsAt: '2027-06-01' }).word).toBe('Key refused');
    expect(read({ keyCheck: refused }).word).toBe('Key refused');
  });

  it('keeps the last answer with its time when nobody answers now', () => {
    const state = read({ keyCheck: { ...works, failedAt: NOW + 1 } });
    expect(state).toMatchObject({ kind: 'connected', word: "Couldn't check", tone: 'neutral' });
    expect(state.note).toMatch(/^It worked at /);
  });
});
