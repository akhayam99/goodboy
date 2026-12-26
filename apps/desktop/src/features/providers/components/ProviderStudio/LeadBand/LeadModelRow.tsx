import { isModelHidden, roleModelSetPreference } from '@goodboy/core/providers';
import type { ProviderId, WorkspaceId } from '@goodboy/types';
import { RoutingPicker } from '../../../../../shared/components/RoutingPicker';
import { useAppStore } from '../../../../../store';
import { NAMES } from '../../../../../shared/utils/names';
import { SettingRow } from '../../../../settings/settingRow';
import { chatModelKey } from '../../../../conversation/chatRouting';
import { useHiddenModels } from '../../../hooks/useHiddenModels';
import { useResolution } from '../../../hooks/useResolution';
import { OffModelHelp } from '../DefaultsPanel/OffModelHelp';
import { useDefaultsPersistence } from '../DefaultsPanel/useDefaultsPersistence';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly connectedProviderIds: ReadonlyArray<ProviderId>;
};

export const LeadModelRow = ({ workspaceId, connectedProviderIds }: Props) => {
  const preference = useAppStore(
    (state) => state.workspaceOverrides[workspaceId]?.roleModels?.auto ?? null,
  );
  const resolution = useResolution({ role: 'auto', workspaceId });
  const auto = useResolution({
    role: 'auto',
    workspaceId,
    isAutoOnly: true,
  });
  const hidden = useHiddenModels();
  const isOff =
    preference !== null &&
    isModelHidden({
      provider: preference.providerId,
      hidden,
      key: chatModelKey({ provider: preference.providerId, modelId: preference.model }),
    });
  const { busy: isBusy, persistRoleModel } = useDefaultsPersistence({ workspaceId });

  return (
    <SettingRow
      label={`The ${NAMES.lead}`}
      rowKey="lead-model"
      help={
        isOff ? (
          <OffModelHelp
            isBusy={isBusy}
            onReset={() => persistRoleModel({ role: 'auto', preference: null })}
          />
        ) : (
          'Plans, and hands work to agents.'
        )
      }
    >
      <RoutingPicker
        availability="setup"
        ariaLabel="Lead routing"
        connectedProviders={connectedProviderIds}
        provider={preference?.providerId ?? resolution.provider}
        model={preference?.model ?? ''}
        effort={{ editable: false, value: resolution.effort ?? undefined }}
        recommendation={{
          provider: auto.provider,
          model: auto.model,
          effort: auto.effort ?? undefined,
        }}
        recommendationKind="auto"
        autoTrigger="resolved"
        overridden={preference !== null}
        onReset={() => persistRoleModel({ role: 'auto', preference: null })}
        resetLabel="Back to Auto"
        disabled={isBusy}
        onChange={(route) => {
          if (route.provider === '') {
            persistRoleModel({ role: 'auto', preference: null });
            return;
          }
          persistRoleModel({
            role: 'auto',
            preference: roleModelSetPreference({
              choices: [{ providerId: route.provider, model: route.model }],
              effort: auto.effort ?? route.effort,
            }),
          });
        }}
      />
    </SettingRow>
  );
};
