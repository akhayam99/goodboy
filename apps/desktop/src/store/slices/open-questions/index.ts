import { answerDifferently } from './answerDifferently';
import { answerOpenQuestions } from './answerOpenQuestions';
import { clearOpenQuestionScroll } from './clearOpenQuestionScroll';
import { clearQuestionFocus } from './clearQuestionFocus';
import { delegateDoubts } from './delegateDoubts';
import { dismissOpenQuestion } from './dismissOpenQuestion';
import { answerNotAsked } from './held/answerNotAsked';
import { holdAnswer } from './held/holdAnswer';
import { holdStagedAnswers } from './held/holdStagedAnswers';
import { sendHeldAnswer } from './held/sendHeldAnswer';
import { sendWrittenAnswers } from './held/sendWrittenAnswers';
import { settleHeldAnswers } from './held/settleHeldAnswers';
import { undoHeldAnswer } from './held/undoHeldAnswer';
import { loadSessionAnsweredQuestions } from './loadSessionAnsweredQuestions';
import { loadSessionDismissedQuestions } from './loadSessionDismissedQuestions';
import { loadSessionOpenQuestions } from './loadSessionOpenQuestions';
import { loadUnsentAnswers } from './loadUnsentAnswers';
import { requestOpenQuestionScroll } from './requestOpenQuestionScroll';
import { requestQuestionFocus } from './requestQuestionFocus';
import { resolveQuestionDelegate } from './resolveQuestionDelegate';
import { restoreDismissedOpenQuestion } from './restoreDismissedOpenQuestion';
import { retryOpenQuestionDelivery } from './retryOpenQuestionDelivery';
import { sendQuestionAsMessage } from './sendQuestionAsMessage';
import { spawnQuestionDelegates } from './spawnQuestionDelegates';
import { takeAnswerBack } from './takeAnswerBack';
import { takeQuestionBack } from './takeQuestionBack';
import type { SliceDeps } from '../../slice-types';

type NoteAnswerLostParams = {
  readonly ownText: string;
};

export const createOpenQuestionsSlice = ({ set, get }: SliceDeps) => {
  return {
    loadSessionOpenQuestions: loadSessionOpenQuestions({ set, get }),
    followSessionOpenQuestions: loadSessionOpenQuestions({ set, get, isFollowing: true }),
    loadSessionAnsweredQuestions: loadSessionAnsweredQuestions(set),
    loadSessionDismissedQuestions: loadSessionDismissedQuestions(set),
    requestOpenQuestionScroll: requestOpenQuestionScroll(set),
    clearOpenQuestionScroll: clearOpenQuestionScroll(set),
    requestQuestionFocus: requestQuestionFocus({ set }),
    clearQuestionFocus: clearQuestionFocus({ set }),
    answerOpenQuestions: answerOpenQuestions(set, get),
    retryOpenQuestionDelivery: retryOpenQuestionDelivery({ get }),
    loadUnsentAnswers: loadUnsentAnswers({ set, get }),
    dismissOpenQuestion: dismissOpenQuestion(set, get),
    sendQuestionAsMessage: sendQuestionAsMessage(set, get),
    restoreDismissedOpenQuestion: restoreDismissedOpenQuestion(set, get),
    spawnQuestionDelegates: spawnQuestionDelegates(get),
    delegateDoubts: delegateDoubts({ set, get }),
    answerDifferently: answerDifferently({ set, get }),
    resolveQuestionDelegate: resolveQuestionDelegate(set, get),
    takeAnswerBack: takeAnswerBack({ set, get }),
    takeQuestionBack: takeQuestionBack(set, get),
    noteAnswerLost: ({ ownText }: NoteAnswerLostParams): void =>
      answerNotAsked({ set, get, ownText }),
    holdAnswer: holdAnswer({ set, get }),
    holdStagedAnswers: holdStagedAnswers({ get }),
    undoHeldAnswer: undoHeldAnswer({ set, get }),
    sendHeldAnswer: sendHeldAnswer({ set, get }),
    settleHeldAnswers: settleHeldAnswers({ get }),
    sendWrittenAnswers: sendWrittenAnswers({ set, get }),
  };
};
