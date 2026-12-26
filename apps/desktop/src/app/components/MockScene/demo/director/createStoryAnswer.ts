import { nowIso } from '../../../../../store/slices/project-mounts/nowIso';
import type { AppStore } from '../../../../../store/store';
import { storyProvidersOf } from '../../scenes/story/storyProvidersOf';
import { STORY_ROOT_ID } from '../../scenes/story/storyWorld';
import { capCues } from './capCues';
import { createSimulatedAnswer } from './createSimulatedAnswer';
import type { DirectorStore } from './directorTypes';
import { scheduleCues } from './scheduleCues';
import { storyAnswerCues } from './storyAnswerCues';

type Params = {
  readonly store: DirectorStore;
};

export const createStoryAnswer = ({ store }: Params): AppStore['answerOpenQuestions'] => {
  const send = (async (input) => {
    input.onStarted?.();
    const { first } = storyProvidersOf({ state: store.getState() });
    scheduleCues({
      store,
      agentId: STORY_ROOT_ID,
      now: () => nowIso({}),
      cues: capCues({ cues: storyAnswerCues({ provider: first }) }),
    });
    return { blockedOverBudget: false };
  }) satisfies AppStore['sendTurn'];
  return createSimulatedAnswer({ store, send, now: () => nowIso({}) });
};
