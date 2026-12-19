import { formatUsd } from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { valueOrUnknown } from '../../../../shared/utils/valueOrUnknown';
import { OverviewCard } from './OverviewCard';
import { OverviewFact } from './OverviewFact';
import { OverviewSentence } from './OverviewSentence';
import type { MonthSpend } from './spendRowsOf';
import type { OverviewMonth } from './useOverviewMonth';

type Props = {
  readonly month: OverviewMonth;
  readonly spend: MonthSpend;
  readonly onOpen: () => void;
};

type SpendParams = {
  readonly spend: MonthSpend;
};

const spendLineOf = ({ spend }: SpendParams): string =>
  spend.limitUsd === null
    ? formatUsd(spend.spentUsd)
    : `${formatUsd(spend.spentUsd)} of ${formatUsd(spend.limitUsd)}`;

export const MonthCard = ({ month, spend, onOpen }: Props) => {
  const isIdle = month.sessions === 0 && month.merged === 0 && spend.spentUsd === 0;
  return (
    <OverviewCard
      title="This month"
      icon={CONCEPT_ICONS.impact}
      actionLabel="Open Impact"
      onAction={onOpen}
    >
      {isIdle ? (
        <OverviewSentence>Nothing has run this month.</OverviewSentence>
      ) : (
        <dl className="flex flex-col gap-tight">
          <OverviewFact label="Sessions" value={valueOrUnknown({ value: month.sessions })} />
          <OverviewFact
            label="Pull requests merged"
            value={valueOrUnknown({ value: month.merged })}
          />
          <OverviewFact label="Spent of the limits" value={spendLineOf({ spend })} />
        </dl>
      )}
    </OverviewCard>
  );
};
