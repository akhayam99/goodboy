import type { SessionId } from '@goodboy/types';
import type { BrowserStart } from './types';

type Starts = Readonly<Record<SessionId, BrowserStart>>;

type PutParams = {
  readonly starts: Starts;
  readonly sessionId: SessionId;
  readonly start: BrowserStart;
};

type DropParams = {
  readonly starts: Starts;
  readonly sessionId: SessionId;
  readonly delegationId: string;
};

export const withStart = ({ starts, sessionId, start }: PutParams): Starts => ({
  ...starts,
  [sessionId]: start,
});

export const withoutStart = ({ starts, sessionId, delegationId }: DropParams): Starts =>
  starts[sessionId]?.delegationId === delegationId
    ? Object.fromEntries(Object.entries(starts).filter(([key]) => key !== sessionId))
    : starts;
