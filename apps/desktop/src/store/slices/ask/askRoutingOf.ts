import { providersAtLimit } from '@goodboy/core/providers';
import type { ChatId, SessionId } from '@goodboy/types';
import { defaultChatModel } from '../../../features/conversation/defaultChatModel';
import type { AppStore } from '../../store';
import { selectBlockedModels } from '../providers/selectBlockedModels';
import { autoRoutableProviders } from '../../../features/providers/autoRoutableProviders';
import type { AskRouting } from './state';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
  readonly threadId?: ChatId | null;
};

const ASK_DEFAULT_EFFORT = 'low';

export const askRoutingOf = ({
  state,
  sessionId,
  threadId = state.askThreadId[sessionId] ?? null,
}: Params): AskRouting => {
  const thread = (state.askThreads[sessionId] ?? []).find((candidate) => candidate.id === threadId);
  if (thread !== undefined) {
    return { provider: thread.provider, model: thread.model, effort: thread.effort };
  }
  const chosen = state.askRouting[sessionId];
  if (chosen !== undefined) {
    return chosen;
  }
  const connected = autoRoutableProviders({ providers: state.providers });
  const choice = defaultChatModel({
    connected,
    hidden: selectBlockedModels({ state }),
    atLimit: providersAtLimit({ limits: state.providerLimits ?? {}, nowMs: Date.now() }),
  });
  return { provider: choice.provider, model: choice.model, effort: ASK_DEFAULT_EFFORT };
};
