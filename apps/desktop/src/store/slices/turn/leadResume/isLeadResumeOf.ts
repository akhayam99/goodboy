import { providerFlags } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import type { SendTurnInput } from '../types';

export type IsLeadResumeOfParams = Readonly<{
  input: Pick<SendTurnInput, 'leadResumeContent' | 'retry'>;
  agent: Readonly<{
    providerSessionId?: string | undefined;
    providerSessionProviderId?: ProviderId | undefined;
  }> | null;
  provider: ProviderId;
  kind: string;
}>;

export const isLeadResumeOf = ({ input, agent, provider, kind }: IsLeadResumeOfParams): boolean =>
  kind === 'auto' &&
  !providerFlags({ id: provider }).shouldReplayHistoryAsText &&
  input.leadResumeContent !== undefined &&
  input.retry === undefined &&
  agent !== null &&
  agent.providerSessionId !== undefined &&
  agent.providerSessionProviderId === provider;
