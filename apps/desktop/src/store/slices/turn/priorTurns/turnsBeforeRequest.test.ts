import { describe, expect, it } from 'vitest';
import { brandId, type IsoDateTime, type ProviderRunId, type TurnEvent } from '@goodboy/types';
import { turnsBeforeRequest } from './turnsBeforeRequest';

const RUN = brandId<ProviderRunId>({ value: 'run-ledger-core' });
const NOW = brandId<IsoDateTime>({ value: '2026-07-30T00:00:00.000Z' });

const user = (text: string): TurnEvent => ({ kind: 'user_text', runId: RUN, text, at: NOW });
const reply = (delta: string): TurnEvent => ({
  kind: 'assistant_text',
  runId: RUN,
  delta,
  at: NOW,
});

describe('turnsBeforeRequest', () => {
  it('leaves out the request that is being sent and what a failed attempt wrote after it', () => {
    const earlier = [user('plan it'), reply('Two steps.')];

    expect(turnsBeforeRequest({ events: [...earlier, user('go'), reply('Starting')] })).toEqual(
      earlier,
    );
  });

  it('gives nothing for a first request, sent again after no answer too', () => {
    expect(turnsBeforeRequest({ events: [user('plan it')] })).toEqual([]);
    expect(turnsBeforeRequest({ events: [user('plan it'), reply('\n'), user('plan it')] })).toEqual(
      [],
    );
  });

  it('keeps an earlier request that got no answer', () => {
    const earlier = [user('plan it')];

    expect(turnsBeforeRequest({ events: [...earlier, user('go')] })).toEqual(earlier);
  });

  it('keeps an equal request that was answered', () => {
    const earlier = [user('go'), reply('Done, more?')];

    expect(turnsBeforeRequest({ events: [...earlier, user('go')] })).toEqual(earlier);
  });
});
