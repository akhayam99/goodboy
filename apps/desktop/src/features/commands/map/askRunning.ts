import { runningAnswerOf } from '../answers/runningAnswerOf';
import type { AnyVoiceCommand } from '../voiceCommand';
import { askCommand } from './askCommand';

export const ASK_RUNNING: AnyVoiceCommand = askCommand<Record<string, never>>({
  id: 'ask.running',
  args: {},
  phrases: {
    it: ['chi sta lavorando', 'quali agenti stanno lavorando', 'cosa sta girando'],
    en: ['what is running', 'which agents are running', 'who is working'],
  },
  describe: () => 'Agents running now',
  answer: ({ state, now }) => runningAnswerOf({ state, now }),
});
