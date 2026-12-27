import { vi } from 'vitest';
import type { listSlotsOfSessions } from '@goodboy/db';

export const sessionLinesSpy = vi.fn<typeof listSlotsOfSessions>(
  async ({ sessionIds }) => new Map(sessionIds.map((sessionId) => [sessionId, []])),
);
