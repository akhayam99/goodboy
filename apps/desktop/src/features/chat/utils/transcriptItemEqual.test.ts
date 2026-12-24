// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type ProviderRunId } from '@goodboy/types';
import type { TranscriptItem } from './transcript-items';
import { transcriptItemEqual } from './transcriptItemEqual';

const MOVE: Extract<TranscriptItem, { kind: 'provider_moved' }> = {
  kind: 'provider_moved',
  key: 'move-1',
  runId: brandId<ProviderRunId>({ value: 'run-1' }),
  from: 'anthropic',
  to: 'codex',
  model: null,
  cause: 'rate_limit',
  detail: 'Too many requests',
  stopped: [],
};

describe('transcriptItemEqual', () => {
  it('sees the processes a move stopped and the reason it gives', () => {
    const stopped = [{ pid: 41, name: 'vite', port: 5173 }];

    expect(transcriptItemEqual({ previous: MOVE, next: { ...MOVE } })).toBe(true);
    expect(transcriptItemEqual({ previous: MOVE, next: { ...MOVE, stopped } })).toBe(false);
    expect(
      transcriptItemEqual({
        previous: { ...MOVE, stopped },
        next: { ...MOVE, stopped: stopped.map((process) => ({ ...process })) },
      }),
    ).toBe(true);
    expect(transcriptItemEqual({ previous: MOVE, next: { ...MOVE, detail: 'Later' } })).toBe(false);
  });
});
