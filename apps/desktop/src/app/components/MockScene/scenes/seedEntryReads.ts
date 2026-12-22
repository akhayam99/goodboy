import { useAppStore } from '../../../../store';

type MissingParams = {
  readonly sessionIds: ReadonlyArray<string>;
  readonly current: Readonly<Record<string, unknown>>;
};

const missingOf = ({ sessionIds, current }: MissingParams): Readonly<Record<string, never[]>> =>
  Object.fromEntries(sessionIds.filter((id) => current[id] === undefined).map((id) => [id, []]));

export const seedEntryReads = (): void => {
  useAppStore.setState((state) => {
    const sessionIds = state.sessions.map((session) => session.id);
    return {
      sessionEvents: {
        ...missingOf({ sessionIds, current: state.sessionEvents }),
        ...state.sessionEvents,
      },
      sessionOpenQuestions: {
        ...missingOf({ sessionIds, current: state.sessionOpenQuestions }),
        ...state.sessionOpenQuestions,
      },
      sessionNextStepOutcomes: {
        ...missingOf({ sessionIds, current: state.sessionNextStepOutcomes }),
        ...state.sessionNextStepOutcomes,
      },
      sessionLiveWork: {
        ...missingOf({ sessionIds, current: state.sessionLiveWork }),
        ...state.sessionLiveWork,
      },
    };
  });
};
