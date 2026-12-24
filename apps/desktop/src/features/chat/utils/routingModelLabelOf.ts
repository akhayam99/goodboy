import { providerIdOf } from '../../../shared/utils/providerIdOf';
import type { AgentRouting } from '../../../store/slices/turn/agentRouting/agentRoutingOf';
import { modelLabel } from './chat-constants';

type Params = {
  readonly routing: Pick<AgentRouting, 'provider' | 'model'> | null;
};

export const routingModelLabelOf = ({ routing }: Params): string | null =>
  routing === null || routing.model === null
    ? null
    : modelLabel(routing.model, providerIdOf({ value: routing.provider }));
