import type { MailList, MailListRequest } from '@goodboy/types';
import { mailCommands } from '../../../features/mail/mailCommands';
import { timeLimitOf } from '../../../features/voice/tasks/timeLimitOf';

type Params = {
  readonly request: MailListRequest;
};

const ANSWER_LIMIT_MS = 4 * 60 * 1000;

export const mailAnswerOf = ({ request }: Params): Promise<MailList> => {
  const { timeUp, clear } = timeLimitOf({ limitMs: ANSWER_LIMIT_MS });
  const late = timeUp.then((): never => {
    throw new Error('Your mail took too long to answer.');
  });
  return Promise.race([mailCommands.list({ request }), late]).finally(clear);
};
