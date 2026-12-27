import { acpRunOf } from './acpRun';

type Params = {
  readonly model: string;
};

export const acpAgentIdOf = ({ model }: Params): string => acpRunOf({ model })?.agentId ?? model;
