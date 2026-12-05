import type { AcpAgent, AcpModel } from '@goodboy/types';
import { acpModelsOf } from './acpModels';

let currentAgents: ReadonlyArray<AcpAgent> = [];
let currentModels: ReadonlyArray<AcpModel> = [];

type Params = {
  readonly agents: ReadonlyArray<AcpAgent>;
};

export const setAcpAgents = ({ agents }: Params): void => {
  currentAgents = agents;
  currentModels = agents.flatMap((agent, order) => acpModelsOf({ agent, order }));
};

export const readAcpCatalog = (): ReadonlyArray<AcpModel> => currentModels;

export const readAcpAgents = (): ReadonlyArray<AcpAgent> => currentAgents;
