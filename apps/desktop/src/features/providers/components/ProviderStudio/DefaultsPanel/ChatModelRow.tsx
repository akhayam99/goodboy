import { useMemo } from 'react';
import { providersAtLimit } from '@goodboy/core/providers';
import { CHAT_PROVIDER_IDS, type ProviderId, type WorkspaceId } from '@goodboy/types';
import { RoutingPicker } from '../../../../../shared/components/RoutingPicker';
import { savedRouteEffort } from '../../../../../shared/components/RoutingPicker/savedRouteEffort';
import { useChatDefaultModel } from '../../../../../shared/hooks/useChatDefaultModel';
import { chatModelId, chatModelKey, shownChatEffort } from '../../../../conversation/chatRouting';
import { defaultChatRouting } from '../../../../workspace-chat/defaultChatRouting';
import { useHiddenModels } from '../../../hooks/useHiddenModels';
import { SettingRow } from '../../../../settings/settingRow';
import { useAppStore } from '../../../../../store';
import { selectWorkspaceResolvedSettings } from '../../../../../store/slices/overrides/selectResolvedSettings';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly connectedProviderIds: ReadonlyArray<ProviderId>;
  readonly disabled: boolean;
};

export const ChatModelRow = ({ workspaceId, connectedProviderIds, disabled }: Props) => {
  const { saved, save, clear } = useChatDefaultModel({ workspaceId });
  const workspaceDefaultProvider = useAppStore(
    (state) => selectWorkspaceResolvedSettings({ state, workspaceId }).defaultProviderOverride,
  );
  const hidden = useHiddenModels();
  const limits = useAppStore((state) => state.providerLimits);
  const atLimit = useMemo(
    () => providersAtLimit({ limits: limits ?? {}, nowMs: Date.now() }),
    [limits],
  );
  const automatic = defaultChatRouting({
    connected: connectedProviderIds,
    saved: null,
    workspaceDefaultProvider,
    hidden,
    atLimit,
  });
  const provider = saved?.provider ?? automatic.provider;
  const shownEffort = shownChatEffort(saved ?? automatic);
  const offeredProviders = CHAT_PROVIDER_IDS.filter((candidate) =>
    connectedProviderIds.includes(candidate),
  );

  return (
    <SettingRow label="New chats" rowKey="new-chats" help="The model a new chat starts with.">
      <RoutingPicker
        availability="setup"
        ariaLabel="New chats routing"
        connectedProviders={offeredProviders}
        provider={provider}
        model={saved === null ? '' : chatModelId({ provider: saved.provider, model: saved.model })}
        effort={{ editable: true, value: shownEffort }}
        recommendation={{
          provider: automatic.provider,
          model: chatModelId({ provider: automatic.provider, model: automatic.model }),
          effort: shownChatEffort(automatic),
        }}
        recommendationKind="auto"
        autoTrigger="resolved"
        overridden={saved !== null}
        onReset={clear}
        resetLabel="Back to Auto"
        disabled={disabled}
        onChange={(route) => {
          if (route.provider === '') {
            clear();
            return;
          }
          save({
            routing: {
              provider: route.provider,
              model: chatModelKey({ provider: route.provider, modelId: route.model }),
              effort: savedRouteEffort({
                route,
                requested: shownEffort,
                wasSaved: saved?.effort != null,
              }),
            },
          });
        }}
      />
    </SettingRow>
  );
};
