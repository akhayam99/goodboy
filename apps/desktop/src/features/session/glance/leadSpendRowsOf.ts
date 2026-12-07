import { formatUsd } from '@goodboy/ui';
import type { LeadSpend } from '../timeline/leadSpendOf';
import { leadShareOf } from '../timeline/leadShareOf';
import { spendTextOf } from '../../../shared/utils/spendTextOf';

type Params = {
  readonly spend: LeadSpend;
};

export type LeadSpendRow = Readonly<{
  key: 'total' | 'lead' | 'agents' | 'share';
  label: string;
  value: string;
  isWarning: boolean;
}>;

export type LeadSpendFigures = Readonly<{
  chip: string;
  rows: ReadonlyArray<LeadSpendRow>;
}>;

const CENT = 0.005;

export const leadSpendRowsOf = ({ spend }: Params): LeadSpendFigures => {
  const total = spendTextOf({ spentUsd: spend.runUsd }) ?? formatUsd(0);
  const rows: Array<LeadSpendRow> = [
    {
      key: 'total',
      label: spend.isForRequest ? 'This request' : 'This run',
      value: total,
      isWarning: false,
    },
  ];
  if (spend.runUsd - spend.ownUsd < CENT) {
    return { chip: total, rows };
  }
  rows.push(
    { key: 'lead', label: 'Lead', value: formatUsd(spend.ownUsd), isWarning: false },
    {
      key: 'agents',
      label: 'Agents',
      value: formatUsd(spend.runUsd - spend.ownUsd),
      isWarning: false,
    },
  );
  const share = leadShareOf({ spend });
  if (share !== null) {
    rows.push({
      key: 'share',
      label: 'Lead share',
      value: `${share.percent}%`,
      isWarning: share.isOverMark,
    });
  }
  return { chip: total, rows };
};
