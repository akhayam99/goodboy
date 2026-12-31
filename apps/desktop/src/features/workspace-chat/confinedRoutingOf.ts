import type { ProviderId, WorkspaceId } from '@goodboy/types';
import { invokeCommand } from '../../shared/lib/invokeCommand';
import { useAppStore } from '../../store';
import type { ChatRouting } from '../conversation/chatRouting';
import { providerOrderOf } from '../providers/providerOrderOf';
import { defaultRoutingOfWorkspace } from './defaultRoutingOfWorkspace';

type Params = { readonly workspaceId: WorkspaceId };

type OrderParams = { readonly providers: ReadonlyArray<ProviderId> };

const firstConfinedOf = async ({ providers }: OrderParams): Promise<string | null> => {
  try {
    return await invokeCommand<string | null>('chat_confined_provider', { providers });
  } catch {
    return null;
  }
};

export const confinedRoutingOf = async ({ workspaceId }: Params): Promise<ChatRouting | null> => {
  const state = useAppStore.getState();
  const routings = new Map<string, ChatRouting>();
  for (const providerId of providerOrderOf({ state, workspaceId })) {
    const routing = await defaultRoutingOfWorkspace({ state, workspaceId, only: providerId });
    if (routing.provider === providerId) {
      routings.set(providerId, routing);
    }
  }
  const providers = [...routings.values()].map(({ provider }) => provider);
  const confined = providers.length === 0 ? null : await firstConfinedOf({ providers });
  return confined === null ? null : (routings.get(confined) ?? null);
};
