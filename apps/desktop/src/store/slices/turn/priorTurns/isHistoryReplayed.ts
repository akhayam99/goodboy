import { providerFlags } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import type { AgentKind } from '../../../../features/session/agent-kind';
import type { SendTurnInput } from '../types';

type Params = {
  readonly provider: ProviderId;
  readonly origin: SendTurnInput['origin'];
  readonly kind: AgentKind;
  readonly resumeSessionId: string | undefined;
  readonly isSessionLost: boolean;
};

export const isHistoryReplayed = ({
  provider,
  origin,
  kind,
  resumeSessionId,
  isSessionLost,
}: Params): boolean => {
  if (providerFlags({ id: provider }).shouldReplayHistoryAsText) {
    return true;
  }
  const isWrittenByAuto = kind === 'auto' || (origin === 'delegation' && !isSessionLost);
  return resumeSessionId === undefined && !isWrittenByAuto;
};
