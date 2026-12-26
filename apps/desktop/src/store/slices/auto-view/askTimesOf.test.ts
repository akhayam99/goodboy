import { describe, expect, it } from 'vitest';
import type { UserOrigin } from '@goodboy/core/auto';
import { aTree } from '../../../features/auto/testing/autoViewFixtures';
import { userRowOf } from '../../../features/auto/testing/traceFixtures';
import { askTimesOf } from './askTimesOf';

type PayloadParams = {
  readonly origin: UserOrigin;
};

const payloadOf = ({ origin }: PayloadParams) => ({
  kind: 'user',
  text: 'said',
  facts: {},
  origin,
});

describe('askTimesOf', () => {
  it('lists every accepted and pending user message, oldest first, and no dropped one', () => {
    const rows = [
      userRowOf({ id: 'b', createdAt: 900 }),
      userRowOf({ id: 'a', createdAt: 100, state: 'pending' }),
      userRowOf({ id: 'c', createdAt: 500, state: 'dropped' }),
    ];

    expect(askTimesOf({ tree: aTree({}), rows })).toEqual([100, 900]);
  });

  it('counts an answer to a question of the Lead, and no other row the app writes', () => {
    const rows = [
      { ...userRowOf({ id: 'a', createdAt: 100 }), payload: payloadOf({ origin: 'answers' }) },
      { ...userRowOf({ id: 'b', createdAt: 200 }), payload: payloadOf({ origin: 'continue' }) },
      { ...userRowOf({ id: 'c', createdAt: 300 }), payload: payloadOf({ origin: 'system' }) },
    ];

    expect(askTimesOf({ tree: aTree({}), rows })).toEqual([100]);
  });
});
