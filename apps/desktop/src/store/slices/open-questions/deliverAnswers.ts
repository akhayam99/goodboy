import type { AgentId, SessionId } from '@goodboy/types';
import { wrapOpenQuestionAnswers } from '@goodboy/core/context';
import { formatError } from '@goodboy/ui';
import type { ClaimedAnswers } from './claimAnswers';
import { finishAnswers } from './finishAnswers';
import { sendOutTurn } from './sendOutTurn';
import { tellFailedAfterStart } from './tellFailedAfterStart';
import type { GetFn } from './types';

type Params = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly agentId: AgentId | null;
  readonly claimed: ClaimedAnswers;
};

export const deliverAnswers = async ({
  get,
  sessionId,
  agentId,
  claimed,
}: Params): Promise<void> => {
  const sent = await sendOutTurn({
    get,
    input: {
      sessionId,
      content: wrapOpenQuestionAnswers(claimed.text),
      agentId: agentId ?? undefined,
      rowOrigin: 'answers',
      ...(claimed.attachments.length > 0 && { attachments: claimed.attachments }),
      onStarted: claimed.start,
    },
  });
  if (!sent.isOut) {
    await claimed.giveBack({ move: 'not-sent', error: formatError(sent.cause) });
    throw sent.cause;
  }
  tellFailedAfterStart({ get, sessionId, failure: sent.failure });
  await finishAnswers({ get, sessionId, claimed });
};
