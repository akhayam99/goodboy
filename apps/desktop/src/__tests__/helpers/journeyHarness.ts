import { vi } from 'vitest';
import { insertAgent, listAgentsForSessions, recordAgentStatus } from '@goodboy/db';
import type { AgentId, SessionId } from '@goodboy/types';
import { brandedId } from '../../features/history/testing/brandedId';
import type { AgentInsertArgs } from '../../features/workflows/workflows';
import { storySpies, storySqlite } from '../../store/storyHarness';

export const stubProviderRouting = async (): Promise<void> => {
  const routing = await import('../../features/providers/routing');
  vi.mocked(routing.resolveProviderForTurn).mockResolvedValue({
    selectedProvider: 'anthropic',
    selectedModel: 'claude-sonnet-4-5',
    reason: 'preferred',
    fallbackUsed: false,
  });
};

export const bindAgentRowsToSqlite = (): void => {
  storySpies.invokeAgentInsert.mockImplementation((run: AgentInsertArgs) =>
    insertAgent(storySqlite(), run),
  );
  storySpies.invokeAgentList.mockImplementation(async (sessionId: unknown) => {
    const wanted = brandedId<SessionId>({ value: String(sessionId) });
    return [...((await listAgentsForSessions(storySqlite(), [wanted])).get(wanted) ?? [])];
  });
  storySpies.invokeAgentUpdateStatus.mockImplementation((agentId: AgentId, fields) =>
    recordAgentStatus(storySqlite(), agentId, fields),
  );
};
