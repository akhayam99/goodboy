// @vitest-environment node
import { beforeEach, describe, vi } from 'vitest';
import type {
  Agent,
  AgentId,
  IsoDateTime,
  SessionId,
  Workspace,
  WorkspaceId,
} from '@goodboy/types';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));

const { invokeAgentInsertSpy, persistStopSpy } = vi.hoisted(() => ({
  invokeAgentInsertSpy: vi.fn(),
  persistStopSpy: vi.fn(async (..._args: ReadonlyArray<unknown>) => undefined),
}));

const WS_ID = 'ws-1' as WorkspaceId;
const NOW = '2026-06-12T00:00:00.000Z' as IsoDateTime;

const workspace: Workspace = {
  id: WS_ID,
  name: 'ws',
  createdAt: NOW,
  updatedAt: NOW,
} as unknown as Workspace;

vi.mock('@goodboy/db', async () =>
  (await import('../../../test/dbMock')).createDbMock({
    getWorkspaceById: vi.fn(async () => workspace),
    listProjectsForWorkspace: vi.fn(async () => []),
    insertSession: vi.fn(async () => undefined),
    deleteSession: vi.fn(async () => undefined),
    upsertSessionExternalTask: vi.fn(async () => undefined),
    setSetting: vi.fn(async () => undefined),
    upsertContextSlot: vi.fn(async () => undefined),
  }),
);
vi.mock('../../../shared/lib/db', () => ({ tauriDatabase: {} }));
vi.mock('../../../features/workflows/workflows', () => ({
  invokeAgentInsert: invokeAgentInsertSpy,
}));
vi.mock('./materializationSeeds', () => ({ rememberMaterializationSeed: vi.fn() }));

beforeEach(() => {
  vi.clearAllMocks();
  invokeAgentInsertSpy.mockImplementation(
    async (input: { sessionId: SessionId; ordinal: number; name: string }) =>
      ({
        id: `agent-${input.ordinal}` as AgentId,
        sessionId: input.sessionId,
        ordinal: input.ordinal,
        name: input.name,
        status: 'pending',
      }) as Agent,
  );
});

describe('creating a session on a workflow rechecks availability before it spawns', () => {});
