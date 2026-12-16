import { myTasksAnswerOf } from '../answers/myTasksAnswerOf';
import type { AnyVoiceCommand } from '../voiceCommand';
import { askCommand } from './askCommand';

export const ASK_MY_TASKS: AnyVoiceCommand = askCommand<Record<string, never>>({
  id: 'ask.myTasks',
  args: {},
  phrases: {
    it: ['quali sono i miei task aperti', 'quali task ho aperti', 'cosa ho aperto'],
    en: ['what are my open tasks', 'what do I have open', 'which tasks are open'],
    es: ['cuáles son mis tareas abiertas'],
    fr: ['quelles sont mes tâches ouvertes'],
    de: ['welche aufgaben sind offen'],
  },
  describe: () => 'Your open tasks',
  answer: ({ state, now }) => myTasksAnswerOf({ state, now }),
});
