import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { OverviewCard } from './OverviewCard';
import { OverviewFact } from './OverviewFact';
import type { RuleRow } from './rulesRowsOf';

type Props = {
  readonly rows: ReadonlyArray<RuleRow>;
  readonly onOpen: () => void;
};

export const RulesCard = ({ rows, onOpen }: Props) => (
  <OverviewCard
    title="Rules"
    icon={CONCEPT_ICONS.approval}
    actionLabel="Open rules"
    onAction={onOpen}
  >
    <dl className="flex flex-col gap-tight">
      {rows.map((row) => (
        <OverviewFact key={row.label} label={row.label} value={row.value} />
      ))}
    </dl>
  </OverviewCard>
);
