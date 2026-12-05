import type { AcpAgent } from '@goodboy/types';

export type AcpAgentsState = {
  readonly acpAgents: ReadonlyArray<AcpAgent>;
  readonly isAcpAgentsLoaded: boolean;
};

export const acpAgentsInitialState: AcpAgentsState = {
  acpAgents: [],
  isAcpAgentsLoaded: false,
};
