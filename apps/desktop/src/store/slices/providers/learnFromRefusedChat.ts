import { MODEL_CATALOGS } from '@goodboy/core/providers';
import type { ModelKey, ProviderId } from '@goodboy/types';
import type { ChatTurnOutcome } from '../../../features/conversation/chatTurnOutcome';
import { resolveChatModel } from '../../../features/conversation/resolveChatModel';
import { learnFromCliRefusal } from '../turn/learnFromCliRefusal';
import type { GetFn } from '../turn/types';
import type { ProviderAccount } from './accountOf';

type Params = {
  readonly get: GetFn;
  readonly providerId: ProviderId;
  readonly modelKey: ModelKey;
  readonly account: ProviderAccount;
  readonly outcome: ChatTurnOutcome;
};

export const learnFromRefusedChat = ({
  get,
  providerId,
  modelKey,
  account,
  outcome,
}: Params): void => {
  const isKnown = MODEL_CATALOGS[providerId].some((candidate) => candidate.key === modelKey);
  if (outcome.status !== 'failed' || !isKnown) {
    return;
  }
  learnFromCliRefusal({
    get,
    providerId,
    ...account,
    model: resolveChatModel({ provider: providerId, modelKey }).model,
    message: outcome.error,
  });
};
