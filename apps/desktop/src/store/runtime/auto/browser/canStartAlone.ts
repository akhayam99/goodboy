import { startWaitOf, type AutoLevel } from '@goodboy/core/auto';
import type { SiteAnswer } from '../ports';
import { isCoveredLevel } from './isCoveredLevel';

type Params = {
  readonly level: AutoLevel;
  readonly site: string;
  readonly isAsked: boolean;
  readonly answers: ReadonlyArray<SiteAnswer> | null;
};

export const canStartAlone = ({ level, site, isAsked, answers }: Params): boolean => {
  if (startWaitOf({ level, role: 'scout', isProposal: false, isQuestion: isAsked }) === 'ask') {
    return false;
  }
  const answer = answers?.find((entry) => entry.site === site)?.answer;
  return answer === 'wide' || (answer === 'yes' && !isCoveredLevel({ level }));
};
