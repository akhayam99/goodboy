import { ICON_SIZE, formatUsd } from '@goodboy/ui';
import { SpendBar } from '../../../../features/budget/components/spend/SpendBar';
import { ProviderIcon } from '../../../../features/providers/components/ProviderIcon';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { joinFacts } from '../../../../shared/utils/joinFacts';
import { formatDayMonth } from '../../../../shared/utils/time/formatDayMonth';
import { OverviewCard } from './OverviewCard';
import { OverviewSentence } from './OverviewSentence';
import type { ProviderSpendRow } from './spendRowsOf';

type Props = {
  readonly rows: ReadonlyArray<ProviderSpendRow>;
  readonly onOpen: () => void;
};

export const ProvidersCard = ({ rows, onOpen }: Props) => {
  const resetsAtMs = rows.find((row) => row.resetsAtMs !== null)?.resetsAtMs ?? null;
  return (
    <OverviewCard
      title="Providers and spend"
      icon={CONCEPT_ICONS.providers}
      actionLabel="Open spend"
      onAction={onOpen}
    >
      {rows.length === 0 ? (
        <OverviewSentence>No provider has spent anything yet.</OverviewSentence>
      ) : (
        <>
          <ul className="flex flex-col gap-default">
            {rows.map((row) => (
              <li key={row.provider} className="flex flex-col gap-tight">
                <SpendBar
                  label={row.label}
                  valueLabel={formatUsd(row.spentUsd)}
                  {...(row.limitUsd !== null && { metaLabel: `of ${formatUsd(row.limitUsd)}` })}
                  pct={row.ratio}
                  tone={row.tone}
                  icon={<ProviderIcon provider={row.provider} size={ICON_SIZE.control} />}
                />
                <p className="text-meta text-muted-foreground">
                  {joinFacts({
                    facts: [row.role, row.pctUsed === null ? null : `${row.pctUsed}% of the limit`],
                  })}
                </p>
              </li>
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
