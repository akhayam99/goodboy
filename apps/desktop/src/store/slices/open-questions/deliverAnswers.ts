import type { AgentId, SessionId } from '@goodboy/types';
import { wrapOpenQuestionAnswers } from '@goodboy/core/context';
import { formatError } from '@goodboy/ui';
import { CHECK_STATE } from '../notifications/errorRecovery';
import { isReportedError } from '../notifications/reportedError';
import { throwIfRefused } from '../turn/refusal/throwIfRefused';
import type { ClaimedAnswers } from './claimAnswers';
import { finishAnswers } from './finishAnswers';
import type { GetFn } from './types';

type Params = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly agentId: AgentId | null;
  readonly claimed: ClaimedAnswers;
};

const NOT_STARTED = 'The agent did not start. What you answered is kept.';

const AFTER_START_FAILURE = 'The agent failed after it got your answers';

export const deliverAnswers = async ({
  get,
  sessionId,
  agentId,
  claimed,
}: Params): Promise<void> => {
  try {
    const result = await get().sendTurn({
      sessionId,
      content: wrapOpenQuestionAnswers(claimed.text),
      agentId: agentId ?? undefined,
      rowOrigin: 'answers',
      ...(claimed.attachments.length > 0 && { attachments: claimed.attachments }),
      onStarted: claimed.start,
    });
    if (!claimed.hasStarted() && result.isLaneQueued !== true && result.isAlreadySent !== true) {
      throwIfRefused({ result });
      throw new Error(NOT_STARTED);
    }
  } catch (cause) {
    if (!claimed.hasStarted()) {
      await claimed.giveBack({ move: 'not-sent', error: formatError(cause) });
      throw cause;
    }
    if (!isReportedError(cause)) {
      void get().reportError({
        recovery: CHECK_STATE,
        title: AFTER_START_FAILURE,
        error: cause,
        sessionId,
      });
    }
  }
  await finishAnswers({ get, sessionId, claimed });
};
