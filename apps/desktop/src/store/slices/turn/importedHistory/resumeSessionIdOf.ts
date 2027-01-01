import { providerFlags } from '@goodboy/core/providers';
import type { Agent, ProviderId } from '@goodboy/types';
import type { AgentKind } from '../../../../features/session/agent-kind';
import type { SendTurnInput } from '../types';

type Params = {
  readonly origin: SendTurnInput['origin'];
  readonly agent: Agent | null;
  readonly kind: AgentKind;
  readonly provider: ProviderId;
  readonly isLeadResume: boolean;
  readonly isSessionLost: boolean;
};

export const resumeSessionIdOf = ({
  origin,
  agent,
  kind,
  provider,
  isLeadResume,
  isSessionLost,
}: Params): string | undefined =>
  !isSessionLost &&
  !providerFlags({ id: provider }).shouldReplayHistoryAsText &&
  (kind !== 'auto' || isLeadResume) &&
  origin !== 'mount-continuation' &&
  agent?.providerSessionProviderId === provider
    ? agent.providerSessionId
    : undefined;
