import { describe, expect, it } from 'vitest';
import { brandId, type AgentId } from '@goodboy/types';
import type { PushFixState } from '../../store/slices/history/pushFix/pushFixStateOf';
import { rebaseFixerIdOf } from './rebaseFixerIdOf';

const REBASE = brandId<AgentId>({ value: 'agent-rebase-fixer' });
const OTHER = brandId<AgentId>({ value: 'agent-other-fixer' });

const working = (agentId: AgentId): PushFixState => ({ kind: 'working', agentId });

describe('rebaseFixerIdOf', () => {
  it('names the bound agent while the notice says it is fixing', () => {
    expect(
      rebaseFixerIdOf({
        state: 'fixing-push',
        boundAgentId: REBASE,
        fix: working(OTHER),
        isBranchFix: true,
      }),
    ).toBe(REBASE);
  });

  it('adopts an agent nobody else tracks after a failed push', () => {
    const params = { state: 'push-failed' as const, boundAgentId: null, fix: working(OTHER) };

    expect(rebaseFixerIdOf({ ...params, isBranchFix: false })).toBe(OTHER);
    expect(rebaseFixerIdOf({ ...params, isBranchFix: true })).toBeNull();
  });

  it('names nobody in any other state', () => {
    expect(
      rebaseFixerIdOf({
        state: 'conflict',
        boundAgentId: null,
        fix: working(OTHER),
        isBranchFix: false,
      }),
    ).toBeNull();
  });
});
