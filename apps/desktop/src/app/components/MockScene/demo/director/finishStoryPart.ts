import type { IsoDateTime, ProviderId, ProviderRunId } from '@goodboy/types';
import { STORY_CAST, type StoryPart } from '../../scenes/story/storyCast';
import { storyDelegationOf } from '../../scenes/story/storyDelegationOf';
import { STORY_SESSION_ID } from '../../scenes/story/storySessionId';
import { appendTurnEvents } from './appendTurnEvents';
import type { DirectorStore } from './directorTypes';
import { finishAgentTurn } from './finishAgentTurn';
import { putStoryDelegation } from './putStoryDelegation';
import { storyTreeOf } from './storyTreeOf';

type Params = {
  readonly store: DirectorStore;
  readonly at: IsoDateTime;
  readonly part: StoryPart;
  readonly runId: ProviderRunId;
  readonly provider: ProviderId;
  readonly movedFrom?: ProviderId;
  readonly said?: string;
  readonly verified?: Readonly<Record<string, unknown>>;
};

export const finishStoryPart = ({
  store,
  at,
  part,
  runId,
  provider,
  movedFrom,
  said,
  verified,
}: Params): void => {
  const view = storyTreeOf({ store });
  if (view === null) {
    return;
  }
  const { id, summary } = STORY_CAST[part];
  const delegation = storyDelegationOf({
    part,
    treeId: view.tree.id,
    state: 'settled',
    provider,
    createdAt: Date.parse(at),
    settledAt: Date.parse(at),
    ...(movedFrom !== undefined && { movedFrom }),
    ...(verified !== undefined && { verified }),
  });
  const known = view.delegations.find((entry) => entry.id === delegation.id);
  appendTurnEvents({
    store,
    agentId: id,
    events: [
      { kind: 'assistant_text', runId, delta: said ?? summary, at },
      { kind: 'done', runId, at },
    ],
  });
  finishAgentTurn({ store, sessionId: STORY_SESSION_ID, agentId: id, at, isViewed: true });
  putStoryDelegation({
    store,
    delegation: { ...delegation, createdAt: known?.createdAt ?? delegation.createdAt },
  });
};
