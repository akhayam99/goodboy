// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).dbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  TURN_EVENT_CUT_MARK,
  brandId,
  type AgentId,
  type ClaudePermissionMode,
  type WorkspaceId,
} from '@goodboy/types';
import { aSession, aWorkspace, anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../storyHarness';
import { aDelegation, aView } from '../../../features/auto/testing/autoViewFixtures';
import { onceRefusalOf } from './onceRefusalOf';

const HARBORLINE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const LEAD = brandId<AgentId>({ value: 'agent-lead' });

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

type SeedParams = {
  readonly rules: ClaudePermissionMode;
};

const refusalFor = ({ rules }: SeedParams): string | null => {
  const session = aSession({ workspaceId: HARBORLINE });
  const child = anAgent({ sessionId: session.id, parentAgentId: LEAD });
  useAppStore.setState({
    workspaces: [aWorkspace({ id: HARBORLINE, defaultPermissionMode: rules })],
    sessions: [session],
    sessionPhaseRuns: { [session.id]: [child] },
    autoTreeViews: { [session.id]: [aView({})] },
  });
  return onceRefusalOf({
    state: useAppStore.getState(),
    sessionId: session.id,
    agentId: child.id,
    toolName: 'Edit',
    input: { file_path: '/repo/README.md' },
  });
};

describe('allowing one act for an agent of the Lead', () => {
  it('says it cannot be allowed while Rules say Read only', () => {
    expect(refusalFor({ rules: 'plan' })).toContain('Read only');
  });

  it('can be allowed when nobody chose a mode', () => {
    expect(refusalFor({ rules: 'bypassPermissions' })).toBeNull();
  });
});

describe('a request the database kept only in part', () => {
  it.each(['Bash', 'WebFetch', 'Read'])('is never allowed, tool %s', (toolName) => {
    expect(
      onceRefusalOf({
        state: useAppStore.getState(),
        sessionId: null,
        agentId: null,
        toolName,
        input: TURN_EVENT_CUT_MARK,
      }),
    ).toContain('only a part');
  });
});

describe('a yes for an agent that only reads', () => {
  const refusalIn = ({ role, toolName }: { readonly role: string; readonly toolName: string }) => {
    const session = aSession({ workspaceId: HARBORLINE });
    const child = anAgent({ sessionId: session.id, parentAgentId: LEAD });
    const view = aView({});
    const delegation = aDelegation({ key: 'child', role, state: 'running' });
    useAppStore.setState({
      workspaces: [aWorkspace({ id: HARBORLINE, defaultPermissionMode: 'bypassPermissions' })],
      sessions: [session],
      sessionPhaseRuns: { [session.id]: [child] },
      autoTreeViews: {
        [session.id]: [{ ...view, delegations: [{ ...delegation, childAgentId: child.id }] }],
      },
    });
    return onceRefusalOf({
      state: useAppStore.getState(),
      sessionId: session.id,
      agentId: child.id,
      toolName,
      input: { file_path: '/repo/README.md', id: 'HL-412' },
    });
  };

  it('is not offered for a tool the turn would throw away, and the card says why', () => {
    expect(refusalIn({ role: 'reviewer', toolName: 'mcp__tracker__get_issue' })).toContain(
      'only reads',
    );
  });

  it('stays for a read, and for an agent that writes', () => {
    expect(refusalIn({ role: 'reviewer', toolName: 'Read' })).toBeNull();
    expect(refusalIn({ role: 'implementer', toolName: 'mcp__tracker__get_issue' })).toBeNull();
    expect(refusalIn({ role: 'ci-fixer', toolName: 'mcp__tracker__get_issue' })).toBeNull();
  });
});
