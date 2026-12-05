import type { OpenQuestionId, SessionId } from '@goodboy/types';
import type { AppStore } from '../../store/store';
import { questionOwnPlace } from './questionOwnPlace';

type Params = {
  readonly state: Pick<AppStore, 'navigate' | 'requestQuestionFocus' | 'sessionOpenQuestions'>;
  readonly sessionId: SessionId;
  readonly questionId: OpenQuestionId;
};

export const openQuestion = ({ state, sessionId, questionId }: Params): void => {
  const question = (state.sessionOpenQuestions[sessionId] ?? []).find(
    (candidate) => candidate.id === questionId,
  );
  state.requestQuestionFocus({ questionId });
  state.navigate({ to: questionOwnPlace({ sessionId, question }) });
};
