import { describe, expect, it } from 'vitest';
import { brandId, type AgentId, type WorkflowRunId } from '@goodboy/types';
import { nextSessionId } from '@goodboy/types/testing';
import { CONTEXT_ROWS } from '../contextDrawer/contextRows';
import { PLACE_ROWS } from './placeRows';
import type { Location } from './types';
import { withoutRemovedPages } from './withoutRemovedPages';

const SESSION_ID = nextSessionId();
const AGENT_ID = brandId<AgentId>({ value: 'agent-saved' });
const RUN_ID = brandId<WorkflowRunId>({ value: 'run-saved' });

type LocationParams = {
  readonly lens: string;
};

const storedAt = ({ lens }: LocationParams): Location => {
  const stored: Location = JSON.parse(
    JSON.stringify({
      workspaceId: null,
      place: {
        at: 'session',
        sessionId: SESSION_ID,
        view: { lens, agentId: null, target: null },
      },
      studio: null,
      focus: { drawer: null, selection: {}, scroll: {}, revealed: [] },
    }),
  );
  return stored;
};

describe('withoutRemovedPages', () => {
  it.each([
    ['slack:thread:C1:1723456789.000100', { channelId: 'C1', threadTs: '1723456789.000100' }],
    [null, null],
  ])('opens a stored Slack task %s in Team', (recordKey, thread) => {
    const stored: Location = JSON.parse(
      JSON.stringify({
        workspaceId: null,
        place: { at: 'board' },
        studio: {
          kind: 'inbox',
          focus: { provider: 'slack', kind: 'thread', recordKey, sessionId: null },
        },
        focus: { drawer: null, selection: {}, scroll: {}, revealed: [] },
      }),
    );

    expect(withoutRemovedPages({ location: stored }).studio).toEqual({ kind: 'team', thread });
  });

  it('lands a stored explore page on Changes, All files', () => {
    const next = withoutRemovedPages({ location: storedAt({ lens: 'explore' }) });

    expect(next.place).toMatchObject({ at: 'session', view: { lens: 'files', target: null } });
    expect(next.focus.drawer).toBeNull();
    expect(next.focus.returnRows).toEqual({ [PLACE_ROWS.changesMode]: 'all' });
  });

  it('lands a stored scripts page on the overview with nothing open', () => {
    const next = withoutRemovedPages({ location: storedAt({ lens: 'scripts' }) });

    expect(next.place).toMatchObject({ at: 'session', view: { lens: null } });
    expect(next.focus.drawer).toBeNull();
  });

  it('lands a stored Questions page on the Overview, where Needs you holds the open ones', () => {
    const next = withoutRemovedPages({ location: storedAt({ lens: 'questions' }) });

    expect(next.place).toMatchObject({ at: 'session', view: { lens: null, target: null } });
    expect(next.focus.drawer).toBeNull();
  });

  it('drops a stored terminal page without opening a pane', () => {
    const next = withoutRemovedPages({ location: storedAt({ lens: 'terminal' }) });

    expect(next.place).toMatchObject({ at: 'session', view: { lens: null } });
    expect(next.focus.drawer).toBeNull();
  });

  it('opens Settings, iPhone in place of a stored pairing studio', () => {
    const stored: Location = JSON.parse(
      JSON.stringify({ ...storedAt({ lens: 'context' }), studio: { kind: 'companion' } }),
    );

    const next = withoutRemovedPages({ location: stored });

    expect(next.studio).toEqual({ kind: 'settings', focus: { scope: 'app', section: 'iphone' } });
    expect(next.place).toEqual(stored.place);
  });

  it('closes a stored studio this release no longer knows and keeps the page under it', () => {
    const stored: Location = JSON.parse(
      JSON.stringify({ ...storedAt({ lens: 'context' }), studio: { kind: 'terminal' } }),
    );

    const next = withoutRemovedPages({ location: stored });

    expect(next.studio).toBeNull();
    expect(next.place).toEqual(stored.place);
  });

  it.each([
    {
      studio: { kind: 'settings', focus: { scope: 'providers', provider: 'codex' } },
      lands: { kind: 'connections', focus: { kind: 'provider', provider: 'codex' } },
    },
    {
      studio: { kind: 'settings', focus: { scope: 'tools', tool: 'linear' } },
      lands: { kind: 'connections', focus: { kind: 'tool', tool: 'linear' } },
    },
    {
      studio: { kind: 'settings', focus: { scope: 'tools' } },
      lands: { kind: 'connections', focus: null },
    },
    {
      studio: { kind: 'settings', focus: { scope: 'providers' } },
      lands: { kind: 'settings', focus: { scope: 'providers' } },
    },
  ])(
    'restores a stored $studio.focus.scope Settings page where it lives now',
    ({ studio, lands }) => {
      const stored: Location = JSON.parse(
        JSON.stringify({ ...storedAt({ lens: 'context' }), studio }),
      );

      expect(withoutRemovedPages({ location: stored }).studio).toEqual(lands);
    },
  );

  it('keeps a live studio as it was', () => {
    const location: Location = { ...storedAt({ lens: 'context' }), studio: { kind: 'guide' } };

    expect(withoutRemovedPages({ location })).toBe(location);
  });

  it('drops a saved Ask drawer and keeps the page it was open on', () => {
    const stored: Location = JSON.parse(
      JSON.stringify({
        ...storedAt({ lens: 'context' }),
        focus: { drawer: { kind: 'ask', sessionId: SESSION_ID, payload: null }, scroll: {} },
      }),
    );

    const next = withoutRemovedPages({ location: stored });

    expect(next.place).toEqual(storedAt({ lens: 'context' }).place);
    expect(next.focus.drawer).toBeNull();
  });

  it('opens the agent page in place of a saved Auto child panel', () => {
    const stored: Location = JSON.parse(
      JSON.stringify({
        ...storedAt({ lens: 'context' }),
        focus: {
          drawer: { kind: 'auto-child', sessionId: SESSION_ID, payload: { agentId: AGENT_ID } },
          scroll: {},
        },
      }),
    );

    const next = withoutRemovedPages({ location: stored });

    expect(next.place).toEqual({
      at: 'session',
      sessionId: SESSION_ID,
      view: { lens: 'workflows', agentId: AGENT_ID, target: null },
    });
    expect(next.focus.drawer).toBeNull();
  });

  it('opens the step page in place of a saved run step panel', () => {
    const stored: Location = JSON.parse(
      JSON.stringify({
        ...storedAt({ lens: 'workflows' }),
        focus: {
          drawer: {
            kind: 'run-step',
            sessionId: SESSION_ID,
            payload: { runId: RUN_ID, agentId: AGENT_ID },
          },
          scroll: {},
        },
      }),
    );

    const next = withoutRemovedPages({ location: stored });

    expect(next.place).toEqual({
      at: 'session',
      sessionId: SESSION_ID,
      view: { lens: 'workflows', agentId: AGENT_ID, target: { kind: 'run', runId: RUN_ID } },
    });
    expect(next.focus.drawer).toBeNull();
  });

  it('lands a saved panel with no agent on its session', () => {
    const stored: Location = JSON.parse(
      JSON.stringify({
        ...storedAt({ lens: 'workflows' }),
        focus: {
          drawer: { kind: 'auto-child', sessionId: SESSION_ID, payload: null },
          scroll: {},
        },
      }),
    );

    const next = withoutRemovedPages({ location: stored });

    expect(next.place).toMatchObject({ at: 'session', sessionId: SESSION_ID });
    expect(next.focus.drawer).toBeNull();
  });

  it('keeps a live drawer open on its page', () => {
    const drawer: Location['focus']['drawer'] = {
      kind: 'monitoring',
      sessionId: SESSION_ID,
      payload: null,
    };
    const location: Location = {
      ...storedAt({ lens: 'context' }),
      focus: { ...storedAt({ lens: 'context' }).focus, drawer },
    };

    expect(withoutRemovedPages({ location })).toBe(location);
  });

  it('keeps a live page as it was', () => {
    const location = storedAt({ lens: 'context' });

    expect(withoutRemovedPages({ location })).toBe(location);
  });
});

type LevelParams = {
  readonly lens: string;
  readonly agentId: string | null;
  readonly target: unknown;
  readonly selection: Readonly<Record<string, string>>;
  readonly drawer?: unknown;
};

const storedLevel = ({
  lens,
  agentId,
  target,
  selection,
  drawer = null,
}: LevelParams): Location => {
  const stored: Location = JSON.parse(
    JSON.stringify({
      workspaceId: null,
      place: { at: 'session', sessionId: SESSION_ID, view: { lens, agentId, target } },
      studio: null,
      focus: { drawer, selection, scroll: {}, revealed: [] },
    }),
  );
  return stored;
};

describe('withoutRemovedPages, the retired level 2 of the session rail', () => {
  it('lands a stored Auto level on the Auto agent and opens no panel', () => {
    const next = withoutRemovedPages({
      location: storedLevel({
        lens: 'auto',
        agentId: 'agent-auto-root',
        target: null,
        selection: { 'sidebar-level': 'auto', 'auto-row': 'kept' },
      }),
    });

    expect(next.place).toMatchObject({ view: { lens: 'workflows', agentId: 'agent-auto-root' } });
    expect(next.focus.drawer).toBeNull();
  });

  it('lands a stored Agents page on the Runs page, keeping its agent', () => {
    const next = withoutRemovedPages({
      location: storedLevel({
        lens: 'agents',
        agentId: 'agent-implementer',
        target: null,
        selection: {},
      }),
    });

    expect(next.place).toMatchObject({ view: { lens: 'workflows', agentId: 'agent-implementer' } });
    expect(next.focus.drawer).toBeNull();
  });

  it('lands a stored run on the run page and opens no panel', () => {
    const next = withoutRemovedPages({
      location: storedLevel({
        lens: 'workflows',
        agentId: null,
        target: { kind: 'run', runId: 'run-ledger-core' },
        selection: {},
      }),
    });

    expect(next.place).toMatchObject({
      view: { target: { kind: 'run', runId: 'run-ledger-core' } },
    });
    expect(next.focus.drawer).toBeNull();
  });

  it('keeps the tool a stored run had open', () => {
    const drawer = { kind: 'monitoring', sessionId: SESSION_ID, payload: null };
    const next = withoutRemovedPages({
      location: storedLevel({
        lens: 'workflows',
        agentId: null,
        target: { kind: 'run', runId: 'run-ledger-core' },
        selection: {},
        drawer,
      }),
    });

    expect(next.focus.drawer).toEqual(drawer);
  });
});

describe('withoutRemovedPages, address parts no screen reads', () => {
  it('lands a stored agent pane on the agent page itself', () => {
    const next = withoutRemovedPages({
      location: storedLevel({
        lens: 'workflows',
        agentId: 'agent-implementer',
        target: { kind: 'agent', pane: 'transcript' },
        selection: {},
      }),
    });

    expect(next.place).toEqual({
      at: 'session',
      sessionId: SESSION_ID,
      view: { lens: 'workflows', agentId: 'agent-implementer', target: null },
    });
  });

  it('drops a stored Explore folder target', () => {
    const next = withoutRemovedPages({
      location: storedLevel({
        lens: 'branch',
        agentId: null,
        target: { kind: 'explore', mountPath: '/work/ledger-core' },
        selection: {},
      }),
    });

    expect(next.place).toMatchObject({ view: { lens: 'branch', target: null } });
  });

  it('keeps a stored thread and drops the pane it carried', () => {
    const next = withoutRemovedPages({
      location: storedLevel({
        lens: 'review',
        agentId: 'agent-fixer',
        target: { kind: 'thread', threadId: 'gh:PRRT_7', pane: 'brief' },
        selection: {},
      }),
    });

    expect(next.place).toMatchObject({
      view: { target: { kind: 'thread', threadId: 'gh:PRRT_7' } },
    });
    expect(next.place.at === 'session' ? next.place.view.target : null).toEqual({
      kind: 'thread',
      threadId: 'gh:PRRT_7',
    });
  });

  it('loads a stored focus with a selection and reveals as the page it named', () => {
    const next = withoutRemovedPages({
      location: storedLevel({
        lens: 'plans',
        agentId: null,
        target: null,
        selection: { thread: 'gh:PRRT_7' },
      }),
    });

    expect(next.place).toMatchObject({ view: { lens: 'plans', target: null } });
    expect(next.focus.drawer).toBeNull();
  });
});

describe('retired Context and provider addresses', () => {
  it.each([
    ['goal', 'goal'],
    ['decisions', 'decisions'],
    ['last_output_summary', 'summary'],
  ])('restores %s as the Context tab on %s', (lens, section) => {
    const next = withoutRemovedPages({ location: storedAt({ lens }) });
    expect(next.place).toMatchObject({ view: { lens: 'context', target: null } });
    expect(next.focus.drawer).toBeNull();
    expect(next.focus.returnRows).toEqual({ [PLACE_ROWS.contextSection]: section });
  });

  it('keeps a stored Context tab as it was', () => {
    const location = storedAt({ lens: 'context' });

    expect(withoutRemovedPages({ location })).toBe(location);
  });

  it.each(['linear', 'gitlab_issues', 'jira_issues', 'slack_threads'])(
    'restores the former %s list to Overview',
    (lens) => {
      expect(withoutRemovedPages({ location: storedAt({ lens }) }).place).toMatchObject({
        view: { lens: null, target: null },
      });
    },
  );

  it('restores the old Learned section as Explanations', () => {
    const location = storedLevel({
      lens: 'agents',
      agentId: null,
      target: null,
      selection: {},
      drawer: {
        kind: 'context',
        sessionId: SESSION_ID,
        payload: { tab: 'learned', view: 'current' },
      },
    });
    const next = withoutRemovedPages({ location });

    expect(next.place).toMatchObject({ view: { lens: 'context' } });
    expect(next.focus.drawer).toBeNull();
    expect(next.focus.returnRows).toMatchObject({ [PLACE_ROWS.contextSection]: 'explanations' });
  });

  it('keeps the section and the history view of a saved Context panel apart', () => {
    const location = storedLevel({
      lens: 'agents',
      agentId: null,
      target: null,
      selection: {},
      drawer: {
        kind: 'context',
        sessionId: SESSION_ID,
        payload: { section: 'summary', view: 'versions' },
      },
    });
    const next = withoutRemovedPages({ location });

    expect(next.place).toMatchObject({ view: { lens: 'context' } });
    expect(next.focus.returnRows).toMatchObject({
      [CONTEXT_ROWS.section]: 'summary',
      [CONTEXT_ROWS.view]: 'versions',
    });
  });
});
