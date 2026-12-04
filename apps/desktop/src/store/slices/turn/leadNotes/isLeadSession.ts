import type { SessionId } from '@goodboy/types';
import { AUTO_CONFINED_ROLE } from '../confinedRoleOf';
import type { GetFn } from '../types';

type Params = Readonly<{
  get: GetFn;
  sessionId: SessionId;
}>;

export const isLeadSession = ({ get, sessionId }: Params): boolean =>
  (get().sessionPhaseRuns[sessionId] ?? []).some(
    (agent) => agent.kind === AUTO_CONFINED_ROLE && agent.deletedAt === undefined,
  );
