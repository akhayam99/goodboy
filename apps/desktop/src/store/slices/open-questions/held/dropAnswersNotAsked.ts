import type { OpenQuestion, SessionId } from '@goodboy/types';
import type { GetFn, SetFn } from '../../../slice-types';
import { answerDraft } from '../../../../features/context/answerDraft';
import { answerNotAsked } from './answerNotAsked';
import { removeHeldAnswer } from './removeHeldAnswer';

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly questions: ReadonlyArray<OpenQuestion>;
};

export const dropAnswersNotAsked = ({ set, get, sessionId, questions }: Params): void => {
  const gone = get().heldAnswers.filter(
    (held) =>
      held.phase === 'held' &&
      held.sessionId === sessionId &&
      !questions.some((question) => question.id === held.questionId),
  );
  for (const { questionId, ownText } of gone) {
    removeHeldAnswer({ set, questionId });
    answerDraft.drop({ questionId });
    answerNotAsked({ set, get, ownText });
  }
};
