import type { BrowserVisitEnd } from '../../store/slices/browser/types';

type Params = {
  readonly end: BrowserVisitEnd;
  readonly ownerTitle: string;
};

export const visitEndTextOf = ({ end, ownerTitle }: Params): string => {
  if (end === 'archived') {
    return `${ownerTitle} was archived, its tab closed.`;
  }
  if (end === 'deleted') {
    return `${ownerTitle} was deleted, its tab closed.`;
  }
  return `${ownerTitle} was closed, its tab closed.`;
};
