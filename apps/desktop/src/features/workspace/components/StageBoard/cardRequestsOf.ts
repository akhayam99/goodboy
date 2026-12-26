import { PULL_REQUEST_NOUNS } from '@goodboy/core/review-source';
import type { PullRequestHost, SessionStageInfo } from '@goodboy/types';
import { joinFacts } from '../../../../shared/utils/joinFacts';
import { pullRequestStateWordOf } from '../../../branch/pullRequestStateWordOf';
import type { LinkedRequest } from './StageBoardCard/getLinkedRequest';

const MAX_NUMBERS = 3;

export type CardRequests = Readonly<{
  numbers: string;
  label: string;
}>;

type Params = {
  readonly info: Pick<SessionStageInfo, 'requests'>;
  readonly request: LinkedRequest;
  readonly host: PullRequestHost;
};

type Numbered = Readonly<{
  number: number;
  state: LinkedRequest['state'];
  host: PullRequestHost;
}>;

const numberedOf = ({ info, request, host }: Params): ReadonlyArray<Numbered> => {
  const marks = info.requests ?? [];
  if (marks.length > 0) {
    return marks.map((mark) => ({
      number: mark.number,
      state: mark.state,
      host: mark.host ?? host,
    }));
  }
  return request.state === 'none' || request.number === undefined
    ? []
    : [{ number: request.number, state: request.state, host }];
};

export const cardRequestsOf = ({ info, request, host }: Params): CardRequests | null => {
  const listed = numberedOf({ info, request, host });
  const [first] = listed;
  if (first === undefined) {
    return null;
  }
  const shown = listed
    .slice(0, MAX_NUMBERS)
    .map((entry) => `${PULL_REQUEST_NOUNS[entry.host].numberPrefix}${entry.number}`);
  const hidden = listed.length - shown.length;
  const named = listed.map(({ number, state }) =>
    `${number} ${pullRequestStateWordOf({ state })?.toLowerCase() ?? ''}`.trim(),
  );
  const noun = PULL_REQUEST_NOUNS[first.host].long;
  return {
    numbers: joinFacts({ facts: [...shown, hidden > 0 ? `+${hidden}` : null] }),
    label: `Open ${noun}${listed.length > 1 ? 's' : ''} ${named.join(', ')}`,
  };
};
