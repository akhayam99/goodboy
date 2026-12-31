import { browserAskOf } from '@goodboy/core/auto';
import type { AgentId, SessionId } from '@goodboy/types';
import type { SliceDeps } from '../../slice-types';

type Params = {
  readonly get: SliceDeps['get'];
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
};

export const dropAsksOf = async ({ get, sessionId, agentId }: Params): Promise<void> => {
  const state = get();
  const works = (state.autoTreeViews[sessionId] ?? []).flatMap((view) => view.delegations);
  const asked = Object.values(state.browserLends[sessionId] ?? {}).filter(({ tabId, ask }) => {
    const owner = works.find(
      ({ state: step, request }) =>
        step !== 'settled' && browserAskOf({ request })?.tabId === tabId,
    );
    return ask !== null && (owner === undefined || owner.childAgentId === agentId);
  });
  await Promise.all(
    asked.map(({ tabId, ask }) =>
      ask === null
        ? undefined
        : state.answerBrowserAsk({ tabId, sessionId, askId: ask.id, isAllowed: false }),
    ),
  );
};
