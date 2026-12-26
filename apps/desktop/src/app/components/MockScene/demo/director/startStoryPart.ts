import type { IsoDateTime, ProviderId, ProviderRunId } from '@goodboy/types';
import { storyAgentOf } from '../../scenes/story/storyAgentOf';
import { STORY_CAST, type StoryPart } from '../../scenes/story/storyCast';
import { storyDelegationOf } from '../../scenes/story/storyDelegationOf';
import { STORY_SESSION_ID } from '../../scenes/story/storySessionId';
import { addAgent } from './addAgent';
import { appendTurnEvents } from './appendTurnEvents';
import type { DirectorStore } from './directorTypes';
import { putStoryDelegation } from './putStoryDelegation';
import { startAgentTurn } from './startAgentTurn';
import { storyTreeOf } from './storyTreeOf';

type Params = {
  readonly store: DirectorStore;
  readonly at: IsoDateTime;
  readonly part: StoryPart;
  readonly runId: ProviderRunId;
  readonly provider: ProviderId;
};

export const startStoryPart = ({ store, at, part, runId, provider }: Params): void => {
  const view = storyTreeOf({ store });
  if (view === null) {
    return;
  }
  const { id, task } = STORY_CAST[part];
  addAgent({
    store,
    sessionId: STORY_SESSION_ID,
    agent: storyAgentOf({ part, provider, status: 'pending', at }),
  });
  putStoryDelegation({
    store,
    delegation: storyDelegationOf({
      part,
      treeId: view.tree.id,
      state: 'running',
      provider,
      createdAt: Date.parse(at),
    }),
  });
  appendTurnEvents({
    store,
    agentId: id,
    events: [{ kind: 'user_text', runId, text: task, deliveredBy: 'auto', at }],
  });
  startAgentTurn({ store, sessionId: STORY_SESSION_ID, agentId: id, runId, at });
};
