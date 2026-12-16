import type { AppStore } from '../../../../store/store';
import { activityOf } from '../activityOf';
import type { IndexEntry } from '../indexEntry';

type Params = {
  readonly state: AppStore;
};

export const questionEntries = ({ state }: Params): ReadonlyArray<IndexEntry> =>
  state.sessions
    .filter((session) => session.deletedAt == null)
    .flatMap((session) =>
      (state.sessionOpenQuestions[session.id] ?? [])
        .filter((question) => question.status === 'open')
        .map((question): IndexEntry => ({
          value: question.id,
          label: question.text,
          secondary: question.suggestedAnswers,
          detail: null,
          sessionId: session.id,
          projectId: null,
          activityAt: activityOf({ iso: question.createdAt }),
        })),
    );
