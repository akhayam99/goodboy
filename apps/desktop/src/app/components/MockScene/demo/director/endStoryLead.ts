import type { IsoDateTime, ProviderRunId } from '@goodboy/types';
import { STORY_SESSION_ID } from '../../scenes/story/storySessionId';
import { STORY_ROOT_ID } from '../../scenes/story/storyWorld';
import { appendTurnEvents } from './appendTurnEvents';
import type { DirectorStore } from './directorTypes';
import { patchStoryPhase } from './patchStoryPhase';
import { storyTreeOf } from './storyTreeOf';
import { finishAgentTurn } from './finishAgentTurn';

type Params = {
  readonly store: DirectorStore;
  readonly at: IsoDateTime;
  readonly runId: ProviderRunId;
};

export const endStoryLead = ({ store, at, runId }: Params): void => {
  appendTurnEvents({
    store,
    agentId: STORY_ROOT_ID,
    events: [{ kind: 'done', runId, at }],
  });
  finishAgentTurn({
    store,
    sessionId: STORY_SESSION_ID,
    agentId: STORY_ROOT_ID,
    at,
    isViewed: true,
  });
  const isWorkOpen = storyTreeOf({ store })?.delegations.some(({ state }) => state !== 'settled');
  patchStoryPhase({ store, phase: isWorkOpen === true ? 'waiting' : 'answering' });
};
