import { readAcpAgents, readAcpCatalog } from './acpCatalog';

export type AcpRun = {
  readonly agentId: string;
  readonly name: string;
  readonly command: string;
  readonly args: ReadonlyArray<string>;
};

type Params = {
  readonly model: string;
};

export const acpRunOf = ({ model }: Params): AcpRun | null => {
  const entry = readAcpCatalog().find(
    (candidate) => candidate.key === model || candidate.cliId === model,
  );
  if (entry === undefined) {
    return null;
  }
  const agent = readAcpAgents().find((candidate) => candidate.id === entry.acpAgentId);
  if (agent === undefined) {
    return null;
  }
  return { agentId: agent.id, name: agent.name, command: agent.command, args: agent.args };
};
