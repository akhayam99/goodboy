import type { PullRequestHost, SessionId } from '@goodboy/types';
import { useAppStore } from '../../store';
import { sessionRequestFetchOf } from '../review-source/sessionRequestFetchOf';

type HostParams = {
  readonly sessionId: SessionId;
};

export const useSessionRequestHost = ({ sessionId }: HostParams): PullRequestHost =>
  useAppStore((s) => sessionRequestFetchOf({ state: s, sessionId }).host);
