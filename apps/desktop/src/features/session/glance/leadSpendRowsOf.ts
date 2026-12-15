import { formatUsd } from '@goodboy/ui';
import type { LeadSpend } from '../timeline/leadSpendOf';
import { leadShareOf } from '../timeline/leadShareOf';
import { spendTextOf } from '../../../shared/utils/spendTextOf';

type Params = {
  readonly spend: LeadSpend;
};

export type LeadSpendRow = Readonly<{
  key: string;
  label: string;
  value: string;
  isWarning: boolean;
}>;

export type LeadSpendFigures = Readonly<{
  chip: string;
  totalLabel: string;
  requestUsd: number | null;
  rows: ReadonlyArray<LeadSpendRow>;
}>;

const CENT = 0.005;
const SHOWN_AGENTS = 3;

export const leadSpendRowsOf = ({ spend }: Params): LeadSpendFigures => {
  const total = spendTextOf({ spentUsd: spend.runUsd }) ?? formatUsd(0);
  const totalLabel = spend.isForRequest ? 'This request' : 'This run';
  const requestUsd = spend.isForRequest ? spend.runUsd : null;
  if (spend.runUsd - spend.ownUsd < CENT) {
    return { chip: total, totalLabel, requestUsd, rows: [] };
  }
  const share = leadShareOf({ spend });
  const lead: LeadSpendRow = {
    key: 'lead',
    label: 'Lead',
    value:
      share === null ? formatUsd(spend.ownUsd) : `${formatUsd(spend.ownUsd)} · ${share.percent}%`,
    isWarning: share?.isOverMark === true,
  };
  const spent = spend.helpers.filter((helper) => helper.usd >= CENT);
  const shown = spent.slice(0, SHOWN_AGENTS).map((helper): LeadSpendRow => ({
    key: `agent:${helper.agentId}`,
    label: helper.name,
    value: formatUsd(helper.usd),
    isWarning: false,
  }));
  const rest = spent.slice(SHOWN_AGENTS);
  if (rest.length === 0) {
    return { chip: total, totalLabel, requestUsd, rows: [lead, ...shown] };
  }
  const more: LeadSpendRow = {
    key: 'more',
    label: `${rest.length} more`,
    value: formatUsd(rest.reduce((sum, helper) => sum + helper.usd, 0)),
    isWarning: false,
  };
  return { chip: total, totalLabel, requestUsd, rows: [lead, ...shown, more] };
};
