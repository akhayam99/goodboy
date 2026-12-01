import { APPLIED_IN_TREE_DETAIL, fixedInLine } from './commentOutcomeCopy';
import type { RowFix } from './rowFix';

export const ROW_FIX_COPY = {
  seeDiff: 'Open in Changes',
  seeDiffOf: 'Open in Changes of',
  seeChanges: 'Open in Changes',
  review: 'Review the fix',
} as const;

type Params = {
  readonly fix: RowFix;
};

export const rowFixLineOf = ({ fix }: Params): string => {
  switch (fix.kind) {
    case 'fixed':
      if (fix.isInWorkingTree === true) {
        return APPLIED_IN_TREE_DETAIL;
      }
      return fix.isReview
        ? `${fixedInLine({ sha: fix.sha })} · ${ROW_FIX_COPY.review}`
        : fixedInLine({ sha: fix.sha });
    case 'failed':
      return fix.sentence;
    default: {
      const exhaustive: never = fix;
      return exhaustive;
    }
  }
};
