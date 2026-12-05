import { answerDifferently } from './answerDifferently';
import { answerOpenQuestions } from './answerOpenQuestions';
import { clearOpenQuestionScroll } from './clearOpenQuestionScroll';
import { clearQuestionFocus } from './clearQuestionFocus';
import { delegateDoubts } from './delegateDoubts';
import { dismissOpenQuestion } from './dismissOpenQuestion';
import { flagUndeliveredAnswers } from './flagUndeliveredAnswers';
import { loadSessionAnsweredQuestions } from './loadSessionAnsweredQuestions';
import { loadSessionDismissedQuestions } from './loadSessionDismissedQuestions';
import { loadSessionOpenQuestions } from './loadSessionOpenQuestions';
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

export const createOpenQuestionsSlice = ({ set, get }: SliceDeps) => {
  return {
    loadSessionOpenQuestions: loadSessionOpenQuestions(set),
    loadSessionAnsweredQuestions: loadSessionAnsweredQuestions(set),
    loadSessionDismissedQuestions: loadSessionDismissedQuestions(set),
    requestOpenQuestionScroll: requestOpenQuestionScroll(set),
    clearOpenQuestionScroll: clearOpenQuestionScroll(set),
    requestQuestionFocus: requestQuestionFocus({ set }),
    clearQuestionFocus: clearQuestionFocus({ set }),
    answerOpenQuestions: answerOpenQuestions(set, get),
    retryOpenQuestionDelivery: retryOpenQuestionDelivery({ set, get }),
    flagUndeliveredAnswers: flagUndeliveredAnswers({ set, get }),
    dismissOpenQuestion: dismissOpenQuestion(set, get),
    sendQuestionAsMessage: sendQuestionAsMessage(set, get),
    restoreDismissedOpenQuestion: restoreDismissedOpenQuestion(set, get),
    spawnQuestionDelegates: spawnQuestionDelegates(get),
    delegateDoubts: delegateDoubts({ set, get }),
    answerDifferently: answerDifferently({ set, get }),
    resolveQuestionDelegate: resolveQuestionDelegate(set, get),
    takeAnswerBack: takeAnswerBack({ set, get }),
    takeQuestionBack: takeQuestionBack(set, get),
  };
};
