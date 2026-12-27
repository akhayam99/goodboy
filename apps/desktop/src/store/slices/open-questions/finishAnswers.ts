import type { SessionId } from '@goodboy/types';
import { CHECK_STATE } from '../notifications/errorRecovery';
import type { ClaimedAnswers } from './claimAnswers';
import type { GetFn } from './types';

type Params = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly claimed: ClaimedAnswers;
};

const NOT_RECORDED = "The agent has your answer, but it couldn't be noted";

export const finishAnswers = async ({ get, sessionId, claimed }: Params): Promise<void> => {
  const failure = await claimed.finish();
  if (failure !== null) {
    void get().reportError({
      recovery: CHECK_STATE,
      title: NOT_RECORDED,
      error: failure,
      sessionId,
    });
  }
};
