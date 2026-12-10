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

type ModelParams = Pick<Params, 'providerId' | 'modelKey'>;

const modelOf = ({ providerId, modelKey }: ModelParams): string | null => {
  try {
    return resolveChatModel({ provider: providerId, modelKey }).model;
  } catch {
    return null;
  }
};

export const learnFromRefusedChat = ({ get, providerId, modelKey, outcome }: Params): void => {
  if (outcome.status !== 'failed') {
    return;
  }
  const model = modelOf({ providerId, modelKey });
  if (model === null) {
    return;
  }
  const state = get();
  learnFromCliRefusal({
    get,
    providerId,
    accountId: accountIdOf({ providers: state.providers, providerId }),
    plan: accountPlanOf({ state, providerId }),
    model,
    message: outcome.error,
  });
};
