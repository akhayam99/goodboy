import type { AcpAgent, AcpModel } from '@goodboy/types';

export const ACP_CONTEXT_WINDOW = 128_000;

type Params = {
  readonly agent: AcpAgent;
  readonly order: number;
};

export const acpModelsOf = ({ agent, order }: Params): ReadonlyArray<AcpModel> => [
  {
    key: `${agent.id}/agent`,
    label: agent.name,
    tier: 'turn',
    contextWindow: ACP_CONTEXT_WINDOW,
    presentation: {
      family: 'other',
      group: agent.name,
      version: '',
      order,
      costTier: 'mid',
    },
    provider: 'acp',
    cliId: agent.id,
    efforts: [],
    defaultEffort: 'medium',
    acpAgentId: agent.id,
  },
];
