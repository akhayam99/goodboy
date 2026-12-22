import { EmptyLine } from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { IntegrationGlyph } from '../../../../shared/components/IntegrationGlyph';
import type { IntegrationGlyphProvider } from '../../../../shared/components/IntegrationGlyph';
import { OverviewCard } from './OverviewCard';
import { OverviewRow } from './OverviewRow';
import type { AccountRow } from './accountRowsOf';

type OpenAccountParams = {
  readonly provider: IntegrationGlyphProvider;
};

type Props = {
  readonly rows: ReadonlyArray<AccountRow>;
  readonly onOpen: () => void;
  readonly onOpenAccount: (params: OpenAccountParams) => void;
};

export const AccountsCard = ({ rows, onOpen, onOpenAccount }: Props) => (
  <OverviewCard
    title="Accounts"
    icon={CONCEPT_ICONS.connections}
    actionLabel="Open Accounts"
    onAction={onOpen}
  >
    {rows.length === 0 ? (
      <EmptyLine>No account is connected yet.</EmptyLine>
    ) : (
      <ul className="flex flex-col gap-tight">
        {rows.map((row) => (
          <OverviewRow
            key={row.provider}
            label={`Open ${row.name}`}
            name={row.name}
            openLabel="Open account"
            onOpen={() => onOpenAccount({ provider: row.provider })}
          >
            <IntegrationGlyph provider={row.provider} size="sm" />
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-body text-foreground">{row.name}</span>
              <span className="truncate text-meta text-muted-foreground">{row.detail}</span>
            </span>
          </OverviewRow>
        ))}
      </ul>
    )}
  </OverviewCard>
);
