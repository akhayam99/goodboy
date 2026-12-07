import { vi } from 'vitest';

export const olderRunsSpies = {
  listSessionsWithOlderRuns: vi.fn(async (_params: unknown): Promise<ReadonlyArray<string>> => []),
  exportOlderRunsOfSession: vi.fn(async (_params: unknown) => ({ status: 'exported', runs: 1 })),
  dropExportedOlderRuns: vi.fn(async (_params: unknown): Promise<void> => undefined),
};
