import type { SessionId } from '@goodboy/types';

type Params = {
  readonly sessionId: SessionId;
};

export const pickLeadKeyOf = ({ sessionId }: Params): string => `browser-pick:${sessionId}`;
