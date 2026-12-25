import type { SessionId } from '@goodboy/types';
import { createLatestOnly } from '../../store/runtime/state-writes/latestOnly';

type SessionKeyParams = {
  readonly sessionId: SessionId;
};

export const browserPaneRequests = {
  opens: createLatestOnly(),
  facts: createLatestOnly(),
  history: createLatestOnly(),
  favicons: createLatestOnly(),
  waking: new Map<string, Promise<string | null>>(),
  opened: new Set<string>(),
  ended: new Set<string>(),
  openKey: ({ sessionId }: SessionKeyParams) => `open:${sessionId}`,
  factsKey: ({ sessionId }: SessionKeyParams) => `facts:${sessionId}`,
};
