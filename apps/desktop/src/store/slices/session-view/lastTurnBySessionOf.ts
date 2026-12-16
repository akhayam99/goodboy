import type { Session } from '@goodboy/types';
import type { AppState } from '../../types';

type Params = {
  readonly state: Pick<AppState, 'sessionPhaseRuns'>;
  readonly sessions: ReadonlyArray<Session>;
};

export const lastTurnBySessionOf = ({ state, sessions }: Params): Record<string, string> => {
  const picked: Record<string, string> = {};
  for (const { id: sessionId } of sessions) {
    for (const run of state.sessionPhaseRuns[sessionId] ?? []) {
      const finished = run.lastFinishedAt ?? null;
      const known = picked[sessionId];
      if (finished !== null && (known === undefined || finished > known)) {
        picked[sessionId] = finished;
      }
    }
  }
  return picked;
};
