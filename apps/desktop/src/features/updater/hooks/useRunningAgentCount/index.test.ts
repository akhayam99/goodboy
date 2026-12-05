import { describe, expect, it } from 'vitest';
import type { AgentId } from '@goodboy/types';
import { countLiveWork } from './index';

const liveWork = (partial: Partial<Parameters<typeof countLiveWork>[0]['liveWork']>) => ({
  runningAgentIds: [],
  blockedAgentIds: [],
  liveSessionIds: [],
  ...partial,
});

describe('countLiveWork', () => {
  it('counts running and blocked work together', () => {
    expect(
      countLiveWork({
        liveWork: liveWork({
          runningAgentIds: ['a' as AgentId, 'b' as AgentId],
          blockedAgentIds: ['c' as AgentId],
        }),
      }),
    ).toBe(3);
  });

  it('is zero when nothing runs', () => {
    expect(countLiveWork({ liveWork: liveWork({}) })).toBe(0);
  });
});
