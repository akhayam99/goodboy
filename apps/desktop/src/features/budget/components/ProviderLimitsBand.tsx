import type { WorkspaceId } from '@goodboy/types';
import { Band } from '@goodboy/ui';
import { SettingRow } from '../../settings/settingRow';
import { useWorkspaceSpend } from '../hooks/useWorkspaceSpend';
import { PROVIDER_LIMITS_COPY } from '../providerLimitsCopy';
import { spendFigures } from '../spendFigures';
import { ProviderLimitRow } from './ProviderLimitRow';

type Props = {
  readonly workspaceId: WorkspaceId;
};

export const ProviderLimitsBand = ({ workspaceId }: Props) => {
  const spend = useWorkspaceSpend({ sinceMs: null });
  const nowMs = Date.now();
  return (
    <Band
      inset="content"
      label={PROVIDER_LIMITS_COPY.band}
      ariaLabel={PROVIDER_LIMITS_COPY.band}
      headingLevel={2}
    >
      <SettingRow
        label={PROVIDER_LIMITS_COPY.label}
        rowKey="provider-limits"
        help={PROVIDER_LIMITS_COPY.help}
        layout="stacked"
      >
        <div className="flex flex-col gap-tight">
          {spend.providers.length === 0 ? (
            <p className="text-meta text-muted-foreground">{PROVIDER_LIMITS_COPY.none}</p>
          ) : null}
          {spend.providers.map((entry) => (
            <ProviderLimitRow
              key={entry.provider}
              workspaceId={workspaceId}
              provider={entry.provider}
              limitUsd={
                spendFigures({ records: [], nowMs, sinceMs: null, budget: entry.budget }).limit
                  ?.limitUsd ?? null
              }
              onSave={({ usd }) => spend.saveProviderCap({ provider: entry.provider, capUsd: usd })}
              onRemove={() => spend.removeProviderCap({ provider: entry.provider })}
            />
          ))}
        </div>
      </SettingRow>
    </Band>
  );
};
