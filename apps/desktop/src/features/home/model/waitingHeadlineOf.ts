import { PULL_REQUEST_NOUNS } from '@goodboy/core/review-source';
import type { OpenQuestion, SessionAttentionReason, SessionStageInfo } from '@goodboy/types';
import type { BrowserLend } from '../../../store/slices/browser-lend/types';
import { lendWaitingTextOf } from '../../browser/lendWords';
import { questionParts } from '../../context/questionParts';
import { attentionWordsOf } from '../../session/session-stage';

type Params = {
  readonly reason: SessionAttentionReason;
  readonly info: SessionStageInfo;
  readonly question: OpenQuestion | null;
  readonly lend: BrowserLend | null;
};

type RequestParams = Pick<Params, 'info'>;

const firstRequestOf = ({ info }: RequestParams): string | null => {
  const [request] = info.requests ?? [];
  return request === undefined
    ? null
    : `${PULL_REQUEST_NOUNS[request.host ?? 'github'].numberPrefix}${request.number}`;
};

export const waitingHeadlineOf = ({ reason, info, question, lend }: Params): string => {
  if (reason === 'open-question' && question !== null) {
    return questionParts({ text: question.text }).title;
  }
  if (reason === 'browser-ask' && lend !== null) {
    return lendWaitingTextOf({ lend });
  }
  const request = firstRequestOf({ info });
  if (reason === 'pr-approved' && request !== null) {
    return `${request} is ready to merge`;
  }
  if (reason === 'changes-requested' && request !== null) {
    return `Changes asked on ${request}`;
  }
  if (reason === 'ci-failed' && request !== null) {
    return `Checks failed on ${request}`;
  }
  return attentionWordsOf({ reason, counts: info });
};
