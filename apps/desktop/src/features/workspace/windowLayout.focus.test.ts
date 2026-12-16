import { describe, expect, it } from 'vitest';
import { parseLocation } from './windowLayout';

const stored = (focus: unknown): unknown =>
  JSON.parse(
    JSON.stringify({
      workspaceId: 'ws-harborline',
      place: {
        at: 'session',
        sessionId: 'session-ledger-core',
        view: { lens: 'activity', agentId: null, target: null },
      },
      studio: null,
      focus,
    }),
  );

describe('parseLocation focus of an agent address', () => {
  it('keeps the agent the Activity page is filtered to', () => {
    const location = parseLocation({
      value: stored({
        drawer: null,
        scroll: {},
        activityAgent: { agentId: 'agent-reviewer', label: 'Reviewer 4.1' },
      }),
    });

    expect(location?.focus.activityAgent).toEqual({
      agentId: 'agent-reviewer',
      label: 'Reviewer 4.1',
    });
  });

  it('keeps the agent whose story the run Agents view opens', () => {
    const location = parseLocation({
      value: stored({
        drawer: null,
        scroll: {},
        runView: { agentId: 'agent-lead', openKey: null, storyAgentId: 'agent-reviewer' },
      }),
    });

    expect(location?.focus.runView).toEqual({
      agentId: 'agent-lead',
      openKey: null,
      storyAgentId: 'agent-reviewer',
    });
  });

  it('drops a malformed address instead of failing the restore', () => {
    const location = parseLocation({
      value: stored({ drawer: null, scroll: {}, activityAgent: { agentId: 7, label: 'x' } }),
    });

    expect(location?.focus.activityAgent).toBeUndefined();
  });
});
