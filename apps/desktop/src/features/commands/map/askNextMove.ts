import { loadRepoFacts } from '../answers/loadRepoFacts';
import { nextMoveAnswerOf } from '../answers/nextMoveAnswerOf';
import type { AnyVoiceCommand } from '../voiceCommand';
import { askCommand } from './askCommand';

export const ASK_NEXT_MOVE: AnyVoiceCommand = askCommand<Record<string, never>>({
  id: 'ask.nextMove',
  args: {},
  phrases: {
    it: [
      'cosa faccio adesso',
      'cosa faccio ora',
      'da dove comincio',
      'cosa mi consigli di fare adesso',
    ],
    en: [
      'what should I do now',
      'what do I do next',
      'where do I start',
      'what should I work on next',
    ],
  },
  describe: () => 'What to do next',
  load: async ({ getState, now }) => {
    const state = getState();
    const workspaceId = state.currentWorkspaceId;
    if (workspaceId !== null && nextMoveAnswerOf({ state, now }).target?.kind !== 'session') {
      await loadRepoFacts({ state, workspaceId });
    }
    return null;
  },
  answer: ({ state, now }) => nextMoveAnswerOf({ state, now }),
});
