import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { IntegrationGlyph } from '../../../../shared/components/IntegrationGlyph';
import { OverviewCard } from './OverviewCard';
import { OverviewSentence } from './OverviewSentence';
import type { AccountRow } from './accountRowsOf';

type Props = {
  readonly rows: ReadonlyArray<AccountRow>;
  readonly onOpen: () => void;
};

export const AccountsCard = ({ rows, onOpen }: Props) => (
  <OverviewCard
    title="Accounts"
    icon={CONCEPT_ICONS.connections}
    actionLabel="Open Accounts"
    onAction={onOpen}
  >
    {rows.length === 0 ? (
      <OverviewSentence>No account is connected yet.</OverviewSentence>
    ) : (
      <ul className="flex flex-col gap-tight">
        {rows.map((row) => (
          <li key={row.provider} className="flex min-w-0 items-center gap-default">
            <IntegrationGlyph provider={row.provider} size="sm" />
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-body text-foreground">{row.name}</span>
              <span className="truncate text-meta text-muted-foreground">{row.detail}</span>
            </span>
          </li>
        ))}
      </ul>
    )}
  </OverviewCard>
);
