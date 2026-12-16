import type { StepDirection } from '../../calendar/calendarStepOf';
import { calendarStepDaysOf } from '../../calendar/calendarStepDaysOf';
import { CALENDAR_SPAN_KEY } from '../../calendar/calendarSpanKey';
import { parseCalendarSpan } from '../../calendar/parseCalendarSpan';
import { stepShownDay } from '../../calendar/stepShownDay';
import type { AppStore } from '../../../store/store';
import type { CommandPhrases } from '../commandPhrases';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { showCalendarFirst } from './showCalendarFirst';

type NoArgs = Record<never, never>;

type Params = {
  readonly id: string;
  readonly direction: StepDirection;
  readonly phrases: CommandPhrases;
};

type SpanParams = {
  readonly state: AppStore;
};

const calendarSpanOf = ({ state }: SpanParams) => {
  const workspaceId = state.currentWorkspaceId;
  return parseCalendarSpan({
    raw: workspaceId === null ? undefined : state.workspaceValues[workspaceId]?.[CALENDAR_SPAN_KEY],
  });
};

export const calendarStepCommand = ({ id, direction, phrases }: Params): AnyVoiceCommand =>
  commandFromStoreWrite<NoArgs>({
    command: {
      id,
      area: 'calendar',
      page: { place: 'calendar' },
      args: {},
      effect: 'navigate',
      risk: 'read',
      undo: 'none',
      phrases,
      pre: ({ state }) =>
        state.currentWorkspaceId === null ? { reason: 'Open a workspace first.' } : null,
      describe: ({ state }) => {
        const unit = calendarSpanOf({ state }) === 'day' ? 'day' : 'week';
        return direction === 1 ? `Show the next ${unit}` : `Show the previous ${unit}`;
      },
      run: async ({ env }) => {
        const state = env.getState();
        const span = calendarSpanOf({ state });
        showCalendarFirst({ state });
        stepShownDay({
          days: calendarStepDaysOf({ shown: env.getState().calendarDaysShown, span }),
          direction,
          now: Date.now(),
        });
        return { isOk: true, touched: [{ kind: 'place', id: 'calendar' }] };
      },
    },
  });
