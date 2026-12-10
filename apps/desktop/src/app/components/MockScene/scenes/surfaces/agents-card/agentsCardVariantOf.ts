import { agentsCardSceneOf, type AgentsCardScene } from './agentsCardSeed';
import type { AgentsCardCount, AgentsCardPhase, AgentsCardVariant } from './agentsCardTypes';
import { agentsLeadSceneOf } from './agentsLeadSeed';
import { agentsTraceOwnerSceneOf, agentsTraceSceneOf } from './agentsTraceSeed';

type Params = {
  readonly count: AgentsCardCount;
  readonly phase: AgentsCardPhase;
  readonly variant: AgentsCardVariant;
};

export const agentsCardVariantOf = ({ count, phase, variant }: Params): AgentsCardScene => {
  switch (variant) {
    case 'card':
      return agentsCardSceneOf({ count, phase });
    case 'trace':
      return agentsTraceSceneOf({ count, phase });
    case 'owner':
      return agentsTraceOwnerSceneOf();
    case 'lead':
      return agentsLeadSceneOf();
    default: {
      const exhaustive: never = variant;
      return exhaustive;
    }
  }
};
