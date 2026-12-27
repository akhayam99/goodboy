// @vitest-environment node
import { brandId, type IsoDateTime, type ProviderRunId, type TurnEvent } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { lastReplyOf } from './lastReplyOf';

const AT = brandId<IsoDateTime>({ value: '2026-12-25T09:00:00.000Z' });

type TurnParams = {
  readonly runId: string;
  readonly reply: string;
};

const turnOf = ({ runId, reply }: TurnParams): ReadonlyArray<TurnEvent> => {
  const run = brandId<ProviderRunId>({ value: runId });
  return [
    { kind: 'user_text', runId: run, text: 'Why twice?', at: AT },
    { kind: 'assistant_text', runId: run, delta: reply, at: AT },
  ];
};

const IMPORTED = turnOf({ runId: 'import:codex:mock-1:1', reply: 'An imported reply' });

describe('lastReplyOf', () => {
  it('returns the reply of the last live turn', () => {
    const live = turnOf({ runId: 'run-1', reply: 'No key.' });

    expect(lastReplyOf({ events: [...IMPORTED, ...live] })).toBe('No key.');
  });

  it('never hands an imported reply on as the word of our own agent', () => {
    expect(lastReplyOf({ events: IMPORTED })).toBeNull();
  });
});
