import type { LeadSpend } from '../timeline/leadSpendOf';
import { leadShareOf } from '../timeline/leadShareOf';
import { spendTextOf } from './spendTextOf';

type Params = {
  readonly spend: LeadSpend;
  readonly isLead: boolean;
};

export type LeadShareText = Readonly<{
  text: string;
  isOverMark: boolean;
}>;

export type LeadSpendTexts = Readonly<{
  spend: string | null;
  spendTotal: string | null;
  share: LeadShareText | null;
}>;

const REQUEST_SUFFIX = ' this request';

export const leadSpendTextsOf = ({ spend, isLead }: Params): LeadSpendTexts => {
  const total = spendTextOf({ spentUsd: spend.runUsd });
  if (!isLead || !spend.hasHelpers) {
    return {
      spend: total === null || !spend.isForRequest ? total : `${total}${REQUEST_SUFFIX}`,
      spendTotal: null,
      share: null,
    };
  }
  const suffix = spend.isForRequest ? REQUEST_SUFFIX : '';
  const own = spendTextOf({ spentUsd: spend.ownUsd });
  const share = total === null ? null : leadShareOf({ spend });
  const scope = spend.isForRequest ? 'this request' : 'this run';
  return {
    spend: own === null ? null : `Lead ${own}${suffix}`,
    spendTotal: total === null ? null : `Run total ${total}${suffix}`,
    share:
      share === null
        ? null
        : {
            text: share.isOverMark
              ? `Lead used ${share.percent}% of ${scope}`
              : `Lead share ${share.percent}%`,
            isOverMark: share.isOverMark,
          },
  };
};
