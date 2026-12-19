import type { Agent } from '@goodboy/types';
import { AUTO_CONFINED_ROLE } from '../../store/slices/turn/confinedRoleOf';

type Params = {
  readonly agents: ReadonlyArray<Pick<Agent, 'kind' | 'deletedAt'>> | undefined;
};

export const hasSessionLead = ({ agents }: Params): boolean =>
  (agents ?? []).some(
    (agent) => agent.kind === AUTO_CONFINED_ROLE && agent.deletedAt === undefined,
  );
