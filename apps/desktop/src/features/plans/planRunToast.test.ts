import { describe, expect, it, vi } from 'vitest';
import type { AgentId, SessionId } from '@goodboy/types';
import { planRunToast } from './planRunToast';

const SESSION_ID = 'session-ledger-core' as SessionId;

const toastFor = (result: Parameters<typeof planRunToast>[0]['result']) => {
  const navigate = vi.fn();
  return { navigate, toast: planRunToast({ result, sessionId: SESSION_ID, navigate }) };
};

describe('planRunToast', () => {
  it('offers Follow as an info toast when an agent runs the plan', () => {
    const agentId = 'agent-plan-started' as AgentId;

    const { toast } = toastFor({ kind: 'started', agentId });

    expect(toast).toMatchObject({
      kind: 'info',
      title: 'Implementer started',
      dedupeKey: `follow:${agentId}`,
      action: { label: 'Follow' },
    });
  });

  it('follows to the agent page as a push', () => {
    const agentId = 'agent-plan-follow' as AgentId;
    const { navigate, toast } = toastFor({ kind: 'started', agentId });

    toast?.action?.onClick();

    expect(navigate).toHaveBeenCalledWith({
      to: { at: 'agent', sessionId: SESSION_ID, agentId },
    });
  });

  it('says nothing when a gate already told the owner why', () => {
    expect(toastFor({ kind: 'refused', reason: null }).toast).toBeNull();
  });

  it('warns with the reason when the plan did not start, and says nothing without one', () => {
    expect(
      toastFor({ kind: 'refused', reason: 'The planner is revising this plan' }).toast,
    ).toEqual({
      kind: 'warning',
      title: 'Plan not started',
      message: 'The planner is revising this plan',
    });
    expect(toastFor({ kind: 'refused', reason: null }).toast).toBeNull();
  });
});
