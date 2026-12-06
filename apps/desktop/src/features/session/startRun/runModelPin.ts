import type { EffortLevel, ProviderId } from '@goodboy/types';
import type { AgentKindRouting } from '../agent-kind';

export type RunModelPin = Readonly<{
  provider: ProviderId;
  model: string;
  effort: EffortLevel;
}>;

type PinParams = {
  readonly pin: RunModelPin;
};

export const agentRoutingOfPin = ({ pin }: PinParams): AgentKindRouting => ({
  provider: pin.provider,
  model: pin.model,
  effort: pin.effort,
});
