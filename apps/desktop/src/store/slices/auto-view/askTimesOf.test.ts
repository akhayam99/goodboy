import { describe, expect, it } from 'vitest';
import { aTree } from '../../../features/auto/testing/autoViewFixtures';
import { userRowOf } from '../../../features/auto/testing/traceFixtures';
import { askTimesOf } from './askTimesOf';

describe('askTimesOf', () => {
  it('lists every accepted and pending user message, oldest first, and no dropped one', () => {
    const rows = [
      userRowOf({ id: 'b', createdAt: 900 }),
      userRowOf({ id: 'a', createdAt: 100, state: 'pending' }),
      userRowOf({ id: 'c', createdAt: 500, state: 'dropped' }),
    ];

    expect(askTimesOf({ tree: aTree({}), rows })).toEqual([100, 900]);
  });
});
