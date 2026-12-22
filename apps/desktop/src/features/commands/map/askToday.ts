import { loadTodayEvents } from '../answers/loadTodayEvents';
import { todayAnswerOf } from '../answers/todayAnswerOf';
import type { AnyVoiceCommand } from '../voiceCommand';
import { askCommand } from './askCommand';

export const ASK_TODAY: AnyVoiceCommand = askCommand<Record<string, never>>({
  id: 'ask.today',
  args: {},
  phrases: {
    it: ['cosa ho oggi', "cosa c'è oggi", 'che impegni ho oggi'],
    en: ['what do I have today', 'what is on today', 'what is due today'],
  },
  describe: () => 'Your day',
  answer: ({ state, now }) => todayAnswerOf({ state, now }),
  load: loadTodayEvents,
});
