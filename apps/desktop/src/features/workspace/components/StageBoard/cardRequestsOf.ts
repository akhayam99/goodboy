import { PULL_REQUEST_NOUNS } from '@goodboy/core/review-source';
import type { PullRequestHost, SessionStageInfo } from '@goodboy/types';
import { pullRequestStateWordOf } from '../../../branch/pullRequestStateWordOf';
import type { PullRequestPresentationState } from '../../../../shared/utils/pullRequestPresentation';
import type { LinkedRequest } from './StageBoardCard/getLinkedRequest';

const MAX_NUMBERS = 3;

export type CardRequest = Readonly<{
  key: string;
  text: string;
  state: PullRequestPresentationState;
}>;

export type CardRequests = Readonly<{
  shown: ReadonlyArray<CardRequest>;
  hiddenCount: number;
  names: string;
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
  const shown = listed.slice(0, MAX_NUMBERS).map((entry, index) => ({
    key: `${index}-${entry.number}`,
    text: `${PULL_REQUEST_NOUNS[entry.host].numberPrefix}${entry.number}`,
    state: entry.state,
  }));
  const named = listed.map(({ number, state }) =>
    `${number} ${pullRequestStateWordOf({ state })?.toLowerCase() ?? ''}`.trim(),
  );
  const noun = PULL_REQUEST_NOUNS[first.host].long;
  const names = `${noun}${listed.length > 1 ? 's' : ''} ${named.join(', ')}`;
  return {
    shown,
    hiddenCount: listed.length - shown.length,
    names,
    label: `Open ${names}`,
  };
};
