import { AUTO_OWN_PROVIDERS } from '@goodboy/core/auto';
import { roleModelSetPreference } from '@goodboy/core/providers';
import type { ProviderId, WorkspaceId } from '@goodboy/types';
import { RoutingPicker } from '../../../../../shared/components/RoutingPicker';
import { useAppStore } from '../../../../../store';
import { NAMES } from '../../../../../shared/utils/names';
import { SettingRow } from '../../../../settings/settingRow';
import { useResolution } from '../../../hooks/useResolution';
import { useDefaultsPersistence } from '../DefaultsPanel/useDefaultsPersistence';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly connectedProviderIds: ReadonlyArray<ProviderId>;
};

export const LeadModelRow = ({ workspaceId, connectedProviderIds }: Props) => {
  const preference = useAppStore(
    (state) => state.workspaceOverrides[workspaceId]?.roleModels?.auto ?? null,
  );
  const resolution = useResolution({ role: 'auto', workspaceId, providers: AUTO_OWN_PROVIDERS });
  const auto = useResolution({
    role: 'auto',
    workspaceId,
    isAutoOnly: true,
    providers: AUTO_OWN_PROVIDERS,
  });
  const { busy: isBusy, persistRoleModel } = useDefaultsPersistence({ workspaceId });
  const offered = connectedProviderIds.filter((id) => AUTO_OWN_PROVIDERS.includes(id));

  return (
    <SettingRow
      label={`${NAMES.lead} model`}
      rowKey="lead-model"
      help="Answers, then hands the work to agents by weight."
    >
      <RoutingPicker
        availability="setup"
        ariaLabel="Lead routing"
        connectedProviders={offered}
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
