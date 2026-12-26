import type { Agent } from '@goodboy/types';
import type { AgentKind } from '../../../../features/session/agent-kind';
import type { SendTurnInput } from '../types';

type Params = {
  readonly origin: SendTurnInput['origin'];
  readonly agent: Agent | null;
  readonly kind: AgentKind;
  readonly provider: string;
  readonly isLeadResume: boolean;
};

export const resumeSessionIdOf = ({
  origin,
  agent,
  kind,
  provider,
  isLeadResume,
}: Params): string | undefined =>
  (kind !== 'auto' || isLeadResume) &&
  origin !== 'mount-continuation' &&
  agent?.providerSessionProviderId === provider
    ? agent.providerSessionId
    : undefined;
