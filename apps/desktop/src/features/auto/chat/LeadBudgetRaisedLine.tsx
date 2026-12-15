import { formatUsd, ICON_SIZE } from '@goodboy/ui';
import { CircleDollarSign } from '@goodboy/ui/icons';

type Props = {
  readonly capUsd: number;
};

export const LeadBudgetRaisedLine = ({ capUsd }: Props) => (
  <p
    data-lead-budget-raised=""
    className="flex min-w-0 items-center gap-tight text-meta text-muted-foreground"
  >
    <CircleDollarSign size={ICON_SIZE.row} aria-hidden className="shrink-0" />
    <span>Budget raised to {formatUsd(capUsd)}</span>
  </p>
);
