import type { ProviderName } from '@goodboy/types';
import { EmptyLine, ICON_SIZE, formatUsd } from '@goodboy/ui';
import { SpendBar } from '../../../../features/budget/components/spend/SpendBar';
import { ProviderIcon } from '../../../../features/providers/components/ProviderIcon';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { joinFacts } from '../../../../shared/utils/joinFacts';
import { formatDayMonth } from '../../../../shared/utils/time/formatDayMonth';
import { OverviewCard } from './OverviewCard';
import { OverviewRow } from './OverviewRow';
import type { ProviderSpendRow } from './spendRowsOf';

type OpenProviderParams = {
  readonly provider: ProviderName;
};

type Props = {
  readonly rows: ReadonlyArray<ProviderSpendRow>;
  readonly onOpen: () => void;
  readonly onOpenProvider: (params: OpenProviderParams) => void;
};

export const ProvidersCard = ({ rows, onOpen, onOpenProvider }: Props) => {
  const resetsAtMs = rows.find((row) => row.resetsAtMs !== null)?.resetsAtMs ?? null;
  return (
    <OverviewCard
      title="Providers and spend"
      icon={CONCEPT_ICONS.providers}
      actionLabel="Open spend"
      onAction={onOpen}
    >
      {rows.length === 0 ? (
        <EmptyLine>No provider has spent anything yet.</EmptyLine>
      ) : (
        <>
          <ul className="flex flex-col gap-default">
            {rows.map((row) => (
              <OverviewRow
                key={row.provider}
                label={`Open ${row.label}`}
                name={row.label}
                openLabel="Open provider"
                onOpen={() => onOpenProvider({ provider: row.provider })}
                className="flex flex-col gap-tight px-2 py-1"
              >
                <SpendBar
                  label={row.label}
                  valueLabel={formatUsd(row.spentUsd)}
                  {...(row.limitUsd !== null && { metaLabel: `of ${formatUsd(row.limitUsd)}` })}
                  pct={row.limitUsd === null ? null : row.ratio}
                  tone={row.tone}
                  icon={<ProviderIcon provider={row.provider} size={ICON_SIZE.control} />}
                />
                <p className="text-meta text-muted-foreground">
                  {joinFacts({
                    facts: [row.role, row.pctUsed === null ? null : `${row.pctUsed}% of the limit`],
                  })}
                </p>
              </OverviewRow>
            ))}
          </ul>
          {resetsAtMs === null ? null : (
            <p className="text-meta text-muted-foreground">
              Limits reset {formatDayMonth({ at: resetsAtMs })}
            </p>
          )}
        </>
      )}
    </OverviewCard>
  );
};
