import { AUTO_RESULTS_HEADING } from '@goodboy/core/auto';
import type { IsoDateTime, ProviderRunId } from '@goodboy/types';
import { STORY_SESSION_ID } from '../../scenes/story/storySessionId';
import { STORY_ROOT_ID } from '../../scenes/story/storyWorld';
import { appendTurnEvents } from './appendTurnEvents';
import type { DirectorStore } from './directorTypes';
import { patchStoryPhase } from './patchStoryPhase';
import { startAgentTurn } from './startAgentTurn';

type Params = {
  readonly store: DirectorStore;
  readonly at: IsoDateTime;
  readonly runId: ProviderRunId;
  readonly read: 'results' | 'message';
};

const READ_TEXT = {
  results: `${AUTO_RESULTS_HEADING}\nEvery agent of this step returned.`,
  message: 'The user wrote to you.',
} as const satisfies Readonly<Record<Params['read'], string>>;

export const startStoryLead = ({ store, at, runId, read }: Params): void => {
  appendTurnEvents({
    store,
    agentId: STORY_ROOT_ID,
    events: [{ kind: 'user_text', runId, text: READ_TEXT[read], deliveredBy: 'auto', at }],
  });
  startAgentTurn({ store, sessionId: STORY_SESSION_ID, agentId: STORY_ROOT_ID, runId, at });
  patchStoryPhase({ store, phase: 'deciding' });
};
