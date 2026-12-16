import type { WorkspaceId } from '@goodboy/types';
import { CALENDAR_SPAN_KEY } from '../../calendar/calendarSpanKey';
import { parseCalendarSpan } from '../../calendar/parseCalendarSpan';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { showCalendarFirst } from './showCalendarFirst';

type ViewArgs = {
  readonly span: string;
  readonly workspace?: WorkspaceId;
};

const SPANS: ReadonlyArray<string> = ['day', 'week'];

export const CALENDAR_VIEW: AnyVoiceCommand = commandFromStoreWrite<ViewArgs>({
  command: {
    id: 'calendar.view',
    area: 'calendar',
    page: { place: 'calendar' },
    args: {
      span: { kind: 'choice', choices: SPANS },
      workspace: { kind: 'workspace', isOptional: true },
    },
    effect: 'write',
    risk: 'reversible',
    undo: { inverse: 'calendar.view' },
    restoredText: 'Calendar view restored',
    phrases: {
      it: ['mostra la vista settimana', 'mostra la vista giorno'],
      en: ['show the week view', 'show the day view'],
      es: ['muestra la vista semanal'],
      fr: ['affiche la vue semaine'],
      de: ['zeig die Wochenansicht'],
    },
    pre: ({ args, state }) => {
      if (!SPANS.includes(args.span)) {
        return { reason: 'The calendar shows a day or a week.' };
      }
      return (args.workspace ?? state.currentWorkspaceId) === null
        ? { reason: 'Open a workspace first.' }
        : null;
    },
    describe: ({ args }) => (args.span === 'day' ? 'Show the day view' : 'Show the week view'),
    run: async ({ args, env }) => {
      const state = env.getState();
      const workspaceId = args.workspace ?? state.currentWorkspaceId;
      if (workspaceId === null) {
        return { isOk: false, reason: 'Open a workspace first.' };
      }
      const before = parseCalendarSpan({
        raw: state.workspaceValues[workspaceId]?.[CALENDAR_SPAN_KEY],
      });
      showCalendarFirst({ state });
      try {
        await state.saveWorkspaceValue({ workspaceId, key: CALENDAR_SPAN_KEY, value: args.span });
      } catch {
        return { isOk: false, reason: "Couldn't change the calendar view." };
      }
      return {
        isOk: true,
        touched: [{ kind: 'workspace', id: workspaceId }],
        inverse: { args: { span: before, workspace: workspaceId } },
      };
    },
  },
});
