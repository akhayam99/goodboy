import type { SessionId } from '@goodboy/types';

export type BrowserArg = {
  readonly session: SessionId;
};

export const BROWSER_ARGS = { session: { kind: 'session', isScreenDefault: true } } as const;
