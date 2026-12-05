import { setAcpAgents } from '@goodboy/core/providers';
import type { AcpAgent } from '@goodboy/types';
import type { SetFn } from './types';

type Params = {
  readonly set: SetFn;
  readonly agents: ReadonlyArray<AcpAgent>;
};

export const applyAcpAgents = ({ set, agents }: Params): void => {
  setAcpAgents({ agents });
  set({ acpAgents: agents, isAcpAgentsLoaded: true });
};
