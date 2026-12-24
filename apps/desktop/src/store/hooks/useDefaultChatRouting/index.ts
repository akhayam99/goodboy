import { useMemo } from 'react';
import { parseHiddenModels, providersAtLimit } from '@goodboy/core/providers';
import { useShallow } from 'zustand/react/shallow';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../index';
import { useProvidersAtLimit } from '../useProvidersAtLimit';
import { selectWorkspaceResolvedSettings } from '../../slices/overrides/selectResolvedSettings';
import { useChatDefaultModel } from '../../../shared/hooks/useChatDefaultModel';
import { autoRoutableProviders } from '../../../features/providers/autoRoutableProviders';
import { SETTING_HIDDEN_MODELS } from '../../../features/settings/settings';
import type { ChatRouting } from '../../../features/conversation/chatRouting';
import { defaultChatRouting } from '../../../features/workspace-chat/defaultChatRouting';

type Params = {
  readonly workspaceId: WorkspaceId;
};

export const useDefaultChatRouting = ({ workspaceId }: Params) => {
  const connected = useAppStore(
    useShallow((state) => autoRoutableProviders({ providers: state.providers })),
  );
  const { saved, read } = useChatDefaultModel({ workspaceId });
  const workspaceDefaultProvider = useAppStore(
    (state) => selectWorkspaceResolvedSettings({ state, workspaceId }).defaultProviderOverride,
  );
  const rawHidden = useAppStore((state) => state.settings?.[SETTING_HIDDEN_MODELS] ?? null);
  const hidden = useMemo(() => parseHiddenModels(rawHidden), [rawHidden]);
  const atLimit = useProvidersAtLimit();
  const routing = useMemo<ChatRouting>(
    () => defaultChatRouting({ connected, saved, workspaceDefaultProvider, hidden, atLimit }),
    [connected, saved, workspaceDefaultProvider, hidden, atLimit],
  );
  const resolve = async (): Promise<ChatRouting> =>
    defaultChatRouting({
      connected,
      saved: await read(),
      workspaceDefaultProvider,
      hidden,
      atLimit: providersAtLimit({
        limits: useAppStore.getState().providerLimits ?? {},
        nowMs: Date.now(),
      }),
    });
  return { routing, resolve };
};
