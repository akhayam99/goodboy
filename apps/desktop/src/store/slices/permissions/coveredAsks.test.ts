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
vi.mock('../../../features/permissions/permissions', async () =>
  (await import('../../storyHarness')).permissionsModuleMock(),
);

import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { brandId, type AgentId, type ProviderRunId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  STORY_NOW,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../storyHarness';

const AGENT_ID = brandId<AgentId>({ value: 'agent-1' });
const RUN_ID = brandId<ProviderRunId>({ value: 'run-1' });
const session = aSession({ goal: 'Refund the duplicate payout' });

type AskParams = {
  readonly toolUseId: string;
  readonly toolName: string;
  readonly command: string;
};

let useAppStore: StoryStore;

const ask = ({ toolUseId, toolName, command }: AskParams): void => {
  const at = STORY_NOW;
  const { appendTurnEvent } = useAppStore.getState();
  appendTurnEvent(AGENT_ID, session.id, {
    kind: 'tool_call_start',
    runId: RUN_ID,
    toolUseId,
    toolName,
    input: { command },
    at,
  });
  appendTurnEvent(AGENT_ID, session.id, {
    kind: 'permission_request',
    runId: RUN_ID,
    toolUseId,
    toolName,
    input: { command },
    at,
  });
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

afterEach(() => {
  vi.unstubAllGlobals();
});

beforeEach(async () => {
  vi.stubGlobal('navigator', {
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
  });
  await resetStoryStore();
  useAppStore.setState({
    sessions: [session],
    sendTurn: async () => ({ blockedOverBudget: false }),
  });
});

it('on Windows a PowerShell rule answers only the asks whose whole command it can read', async () => {
  const toolName = 'PowerShell';
  ask({ toolUseId: 'tu-1', toolName, command: 'git status' });
  ask({ toolUseId: 'tu-2', toolName, command: 'git status --short' });
  ask({ toolUseId: 'tu-3', toolName, command: 'git status @{ a = 1 }' });
  ask({ toolUseId: 'tu-4', toolName: 'Bash', command: 'git status' });

  await useAppStore.getState().allowWithRule({
    sessionId: session.id,
    agentId: AGENT_ID,
    toolUseId: 'tu-1',
    toolName,
    runId: RUN_ID,
    scope: 'workspace',
    pattern: { tool: toolName, argsMatcher: 'git status *' },
  });

  const answered = (useAppStore.getState().transcripts[AGENT_ID] ?? []).flatMap((event) =>
    event.kind === 'permission_decision' ? [event.toolUseId] : [],
  );
  expect(answered.sort()).toEqual(['tu-1', 'tu-2']);
});
