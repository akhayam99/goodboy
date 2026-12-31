import { browserAskOf, startWaitOf, type AutoLevel } from '@goodboy/core/auto';
import { isSiteNamedIn } from '@goodboy/core/auto/site-words';
import type { AutoDelegation } from '@goodboy/db';
import type { SiteAnswer } from '../ports';
import type { OwnPages } from './readOwnPages';
import type { SessionWork } from './readSessionWork';

type Params = {
  readonly level: AutoLevel;
  readonly site: string;
  readonly isAsked: boolean;
  readonly answers: ReadonlyArray<SiteAnswer> | null;
  readonly work: SessionWork;
  readonly own: OwnPages;
};

export type StartsAlone = 'earlier' | 'level';

const WHOLE_LEVEL = 5;
const REFUSED = new Set(['declined', 'not_restarted']);

type LostParams = Pick<Params, 'site'> & {
  readonly delegations: ReadonlyArray<AutoDelegation>;
  readonly isEmpty: boolean;
};

const hasLostAnswer = ({ site, delegations, isEmpty }: LostParams): boolean =>
  delegations.some((delegation) => {
    const ask = browserAskOf({ request: delegation.request });
    if (ask === null) {
      return false;
    }
    const wasLent = ask.tabId !== null || ask.isRestarted;
    const isRefused = REFUSED.has(delegation.reason ?? '');
    return ask.site === site ? wasLent || isRefused : isEmpty && wasLent;
  });

export const startsAloneOf = ({
  level,
  site,
  isAsked,
  answers,
  work,
  own,
}: Params): StartsAlone | null => {
  const wait = startWaitOf({ level, role: 'scout', isProposal: false, isQuestion: isAsked });
  if (wait === 'ask' || answers === null) {
    return null;
  }
  const answer = answers.find((entry) => entry.site === site)?.answer;
  if (answer === 'no') {
    return null;
  }
  if (answer === 'yes') {
    return 'earlier';
  }
  if (level !== WHOLE_LEVEL) {
    return null;
  }
  const { delegations, messages } = work;
  if (answer === undefined && hasLostAnswer({ site, delegations, isEmpty: answers.length === 0 })) {
    return null;
  }
  const isHis =
    own.sites.includes(site) || isSiteNamedIn({ site, texts: messages.map(({ text }) => text) });
  return isHis ? 'level' : null;
};
