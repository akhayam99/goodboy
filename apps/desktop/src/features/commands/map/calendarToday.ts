import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { showCalendarFirst } from './showCalendarFirst';

type NoArgs = Record<never, never>;

export const CALENDAR_TODAY: AnyVoiceCommand = commandFromStoreWrite<NoArgs>({
  command: {
    id: 'calendar.today',
    area: 'calendar',
    page: { place: 'calendar' },
    args: {},
    effect: 'navigate',
    risk: 'read',
    undo: 'none',
    phrases: {
      it: ['mostra oggi nel calendario', 'torna a oggi'],
      en: ['show today in the calendar', 'go to today'],
      es: ['ve a hoy'],
      fr: ["va à aujourd'hui"],
      de: ['geh zu heute'],
    },
    pre: ({ state }) =>
      state.currentWorkspaceId === null ? { reason: 'Open a workspace first.' } : null,
    describe: () => 'Show today in the calendar',
    run: async ({ env }) => {
      const state = env.getState();
      showCalendarFirst({ state });
      state.showCalendarDay({ day: null });
      return { isOk: true, touched: [{ kind: 'place', id: 'calendar' }] };
    },
  },
});
