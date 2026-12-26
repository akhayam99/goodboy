import type { IsoDateTime, ProviderId, ProviderRunId } from '@goodboy/types';
import { fallbackNoticeMessage } from '../../../../../store/slices/turn/fallbackNoticeMessage';
import { STORY_CAST, type StoryPart } from '../../scenes/story/storyCast';
import { storyDelegationOf } from '../../scenes/story/storyDelegationOf';
import { storyModelOf } from '../../scenes/story/storyModelOf';
import { STORY_SESSION_ID } from '../../scenes/story/storySessionId';
import { appendTurnEvents } from './appendTurnEvents';
import type { DirectorStore } from './directorTypes';
import { patchAgent } from './patchAgent';
import { putStoryDelegation } from './putStoryDelegation';
import { startAgentTurn } from './startAgentTurn';
import { storyTreeOf } from './storyTreeOf';

type Params = {
  readonly store: DirectorStore;
  readonly at: IsoDateTime;
  readonly part: StoryPart;
  readonly fromRunId: ProviderRunId;
  readonly toRunId: ProviderRunId;
  readonly from: ProviderId;
  readonly to: ProviderId;
};

export const moveStoryPart = ({ store, at, part, fromRunId, toRunId, from, to }: Params): void => {
  const view = storyTreeOf({ store });
  if (view === null) {
    return;
  }
  const { id, tier } = STORY_CAST[part];
  const model = storyModelOf({ provider: to, tier });
  const known = view.delegations.find((entry) => entry.childAgentId === id);
  putStoryDelegation({
    store,
    delegation: storyDelegationOf({
      part,
      treeId: view.tree.id,
      state: 'running',
      provider: to,
      movedFrom: from,
      createdAt: known?.createdAt ?? Date.parse(at),
    }),
  });
  appendTurnEvents({
    store,
    agentId: id,
    events: [
      {
        kind: 'decision_note',
        runId: fromRunId,
        message: fallbackNoticeMessage({
          provider: from,
          failure: 'usage_limit',
          plan: { provider: to, model },
        }),
        at,
      },
    ],
  });
  patchAgent({
    store,
    sessionId: STORY_SESSION_ID,
    agentId: id,
    patch: { providerOverride: to, modelOverride: model },
  });
  startAgentTurn({ store, sessionId: STORY_SESSION_ID, agentId: id, runId: toRunId, at });
};
