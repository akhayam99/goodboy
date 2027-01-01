import type { ProviderId } from '@goodboy/types';
import { checkProviderAuth, refreshProviderDetection } from '../../../features/providers/providers';
import { applyProviderProbe, takeProbeSeq } from './applyProviderProbe';
import { probeLock } from './probeLock';
import type { GetFn, SetFn } from './types';

export type AgentProviderId = Extract<
  ProviderId,
  'anthropic' | 'codex' | 'cursor' | 'gemini' | 'copilot'
>;

export type ProbeAgentParams = {
  readonly providerId: AgentProviderId;
  readonly isCurrent: () => boolean;
};

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
};

export const probeAgent =
  ({ set, get }: Params) =>
  ({ providerId, isCurrent }: ProbeAgentParams): Promise<void> =>
    probeLock({
      get,
      providerId,
      kind: 'status',
      isAutomatic: false,
      run: async () => {
        const status = await refreshProviderDetection({ id: providerId });
        const auth = status.available ? await checkProviderAuth(providerId) : null;
        if (!isCurrent()) {
          return;
        }
        applyProviderProbe({
          set,
          get,
          seq: takeProbeSeq(),
          statuses: { [providerId]: status },
          authResults: { [providerId]: auth },
          only: [providerId],
        });
      },
    });
