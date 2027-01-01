import type { ProviderId } from '@goodboy/types';
import type { AgentKind } from '../../../../features/session/agent-kind';
import type { SendTurnInput } from '../types';
import { isTextHistorySent } from './isTextHistorySent';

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
  if (isTextHistorySent({ provider, origin, kind })) {
    return true;
  }
  const isWrittenByAuto = kind === 'auto' || (origin === 'delegation' && !isSessionLost);
  return resumeSessionId === undefined && !isWrittenByAuto;
};
