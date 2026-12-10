import { MODEL_CATALOGS } from '@goodboy/core/providers';
import type { ModelKey, ProviderId } from '@goodboy/types';
import type { ChatTurnOutcome } from '../../../features/conversation/chatTurnOutcome';
import { resolveChatModel } from '../../../features/conversation/resolveChatModel';
import { learnFromCliRefusal } from '../turn/learnFromCliRefusal';
import type { GetFn } from '../turn/types';
import { accountIdOf } from './accountIdOf';
import { accountPlanOf } from './accountPlanOf';

type Params = {
  readonly get: GetFn;
  readonly providerId: ProviderId;
  readonly modelKey: ModelKey;
  readonly outcome: ChatTurnOutcome;
};

export const learnFromRefusedChat = ({ get, providerId, modelKey, outcome }: Params): void => {
  const isKnown = MODEL_CATALOGS[providerId].some((candidate) => candidate.key === modelKey);
  if (outcome.status !== 'failed' || !isKnown) {
    return;
  }
  const state = get();
  learnFromCliRefusal({
    get,
    providerId,
    accountId: accountIdOf({ providers: state.providers, providerId }),
    plan: accountPlanOf({ state, providerId }),
    model: resolveChatModel({ provider: providerId, modelKey }).model,
    message: outcome.error,
  });
};
