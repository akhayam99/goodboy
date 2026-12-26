import { describe, expect, it } from 'vitest';
import {
  brandId,
  type IsoDateTime,
  type ProviderRunId,
  type SessionId,
  type TurnEvent,
} from '@goodboy/types';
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

const OTHER_RUN = brandId<ProviderRunId>({ value: 'run-notify-relay' });

const stepTransition: TurnEvent = {
  kind: 'step_transition',
  runId: RUN,
  fromStep: { ordinal: 0, name: 'Plan' },
  toStep: { ordinal: 1, name: 'Build' },
  carryForwardContext: 'Settle the batches first.',
  sessionId: brandId<SessionId>({ value: 'session-ledger' }),
  at: NOW,
};

describe('turnsBeforeRequest', () => {
  it('leaves out the request that is being sent and what a failed attempt wrote after it', () => {
    const earlier = [user('plan it'), reply('Two steps.')];

    expect(turnsBeforeRequest({ events: [...earlier, user('go'), reply('Starting')] })).toEqual(
      earlier,
    );
  });

  it('gives nothing for a first request', () => {
    expect(turnsBeforeRequest({ events: [user('plan it')] })).toEqual([]);
  });

  it('keeps an equal request that got no answer, since it is another request', () => {
    const earlier = [user('plan it'), reply('Two steps.'), user('go')];

    expect(turnsBeforeRequest({ events: [...earlier, user('go')] })).toEqual(earlier);
  });

  it('leaves out a handoff the prompt carries again, until a reply was given', () => {
    const handoff = { ...stepTransition, runId: OTHER_RUN };
    const asked = { ...user('go'), runId: OTHER_RUN };

    expect(turnsBeforeRequest({ events: [handoff, asked, user('go')] })).toEqual([asked]);
    expect(turnsBeforeRequest({ events: [handoff, asked, reply('Done.'), user('next')] })).toEqual([
      handoff,
      asked,
      reply('Done.'),
    ]);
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
