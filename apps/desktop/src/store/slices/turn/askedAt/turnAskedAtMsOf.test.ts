import { describe, expect, it } from 'vitest';
import { brandId, type IsoDateTime, type ProviderRunId, type TurnEvent } from '@goodboy/types';
import { turnAskedAtMsOf } from './turnAskedAtMsOf';

type EventParams = {
  readonly kind: 'user_text' | 'operator_text';
  readonly minute: number;
};

const eventOf = ({ kind, minute }: EventParams): TurnEvent => ({
  kind,
  runId: brandId<ProviderRunId>({ value: `run-${minute}` }),
  text: 'Check the retries',
  at: brandId<IsoDateTime>({ value: `2026-12-27T09:0${minute}:00.000Z` }),
});

const msOf = (minute: number): number => Date.parse(`2026-12-27T09:0${minute}:00.000Z`);

describe('turnAskedAtMsOf', () => {
  it('reads the request of the last turn, not a later time of an older one', () => {
    const events = [
      eventOf({ kind: 'user_text', minute: 9 }),
      eventOf({ kind: 'user_text', minute: 2 }),
    ];

    expect(turnAskedAtMsOf({ events })).toBe(msOf(2));
  });

  it('counts a message sent while the turn was running', () => {
    const events = [
      eventOf({ kind: 'user_text', minute: 2 }),
      eventOf({ kind: 'operator_text', minute: 4 }),
    ];

    expect(turnAskedAtMsOf({ events })).toBe(msOf(4));
  });

  it('knows nothing of an empty chat', () => {
    expect(turnAskedAtMsOf({ events: [] })).toBeUndefined();
  });
});
