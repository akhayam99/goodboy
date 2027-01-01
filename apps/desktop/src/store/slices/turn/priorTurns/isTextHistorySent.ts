import { providerFlags } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import type { AgentKind } from '../../../../features/session/agent-kind';
import type { SendTurnInput } from '../types';

type Params = {
  readonly provider: ProviderId;
  readonly origin: SendTurnInput['origin'];
  readonly kind: AgentKind;
};

export const isTextHistorySent = ({ provider, origin, kind }: Params): boolean =>
  providerFlags({ id: provider }).shouldReplayHistoryAsText &&
  !(kind === 'auto' && origin === 'delegation');
