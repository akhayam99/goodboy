import type { ProviderId } from '@goodboy/types';
import type { AgentRouting } from '../../../store/slices/turn/agentRouting/agentRoutingOf';
import { modelLineOf } from '../../providers/modelLine/modelLineOf';
import { PROVIDER_LABEL } from '../../providers/providerLabel';
import type { DelegationCardModel } from './delegationCardOf';

export type AgentModel = Readonly<{
  provider: ProviderId;
  label: string;
  text: string;
  detail: string;
}>;

type Params = {
  readonly card: DelegationCardModel;
  readonly routing: AgentRouting | undefined;
};

export const agentModelOf = ({ card, routing }: Params): AgentModel | null => {
  const line =
    routing === undefined || routing.provider === null ? card.modelLine : modelLineOf(routing);
  if (line === null || line.provider === null) {
    return null;
  }
  const provider = PROVIDER_LABEL[line.provider];
  const text =
    line.rawId === null && line.name !== provider ? `${provider} · ${line.name}` : provider;
  const label = line.rawId === null && line.name !== provider ? line.name : provider;
  const detail = [text, line.effort].filter((part) => part !== null && part !== '').join(' · ');
  return { provider: line.provider, label, text, detail };
};
