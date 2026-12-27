import { CHECK_STATE } from '../../../../store/slices/notifications/errorRecovery';
import { useCallback } from 'react';
import type { Agent, OpenQuestion, OpenQuestionId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import type { PersistedAnswers } from '../../../../store/slices/open-questions/answerOpenQuestions';
import { askedQuestionsOf } from '../../../../store/slices/open-questions/held/askedQuestionsOf';
import { answerFiles } from '../../../../store/slices/open-questions/answerFiles';
import { toAttachmentInputs } from '../../../attachments/pendingAttachment';
import { answerDraftFiles } from '../../components/QuestionsTab/answerDraftFiles';
import { OpenQuestionDeliveryError } from '../../../../store/slices/open-questions/openQuestionDeliveryError';
import { QuestionNotAskedError } from '../../../../store/slices/open-questions/questionNotAskedError';
import type { QuestionDelegateRequest } from '../../../../store/slices/open-questions/spawnQuestionDelegates';
import { partitionDelegatedQuestions } from '../../questionDelegate';
import {
  askerOf,
  askerQuestions,
  isGroupStaged,
} from '../../components/QuestionsTab/askerQuestions';
import {
  deriveDraftAnswer,
  isDraftReady,
  useOpenQuestions,
  type QuestionDraft,
} from '../../components/QuestionsTab/useOpenQuestions';

type Params = {
  readonly sessionId: SessionId;
  readonly onPersisted?: (persisted: PersistedAnswers) => void;
};

export type AnswerQuestionControls = {
  readonly answer: (question: OpenQuestion) => Promise<void>;
  readonly undo: (questionId: OpenQuestionId) => void;
};

const NO_AGENTS: ReadonlyArray<Agent> = [];

type RequestsParams = {
  readonly questions: ReadonlyArray<OpenQuestion>;
  readonly drafts: Readonly<Record<string, QuestionDraft>>;
};

const delegateRequestsFor = ({
  questions,
  drafts,
}: RequestsParams): ReadonlyArray<QuestionDelegateRequest> =>
  questions.flatMap((question): ReadonlyArray<QuestionDelegateRequest> => {
    const intent = drafts[question.id]?.answerIntent;
    if (intent?.kind !== 'agent') {
      return [];
    }
    return [
      {
        question,
        hints: intent.hints,
        provider: intent.routing.provider,
        model: intent.routing.model,
        effort: intent.routing.effort,
      },
    ];
  });

export const useAnswerQuestion = ({ sessionId, onPersisted }: Params): AnswerQuestionControls => {
  const agents = useAppStore((state) => state.sessionPhaseRuns?.[sessionId] ?? NO_AGENTS);
  const answerOpenQuestions = useAppStore((state) => state.answerOpenQuestions);
  const spawnQuestionDelegates = useAppStore((state) => state.spawnQuestionDelegates);
  const noteAnswerLost = useAppStore((state) => state.noteAnswerLost);
  const reportError = useAppStore((state) => state.reportError);
  const stageAnswer = useOpenQuestions((state) => state.stageAnswer);
  const unstageAnswer = useOpenQuestions((state) => state.unstageAnswer);
  const flashAnswered = useOpenQuestions((state) => state.flashAnswered);
  const clearDraft = useOpenQuestions((state) => state.clearDraft);

  const answer = useCallback(
    async (question: OpenQuestion) => {
      const { drafts, staged } = useOpenQuestions.getState();
      if (!isDraftReady(drafts[question.id])) {
        return;
      }
      stageAnswer(question.id);
      const nowStaged = staged.includes(question.id) ? staged : [...staged, question.id];
      const open = askedQuestionsOf({ state: useAppStore.getState(), sessionId }).filter(
        (candidate) => candidate.status === 'open',
      );
      const { answerable } = partitionDelegatedQuestions({ questions: open, agents });
      const askerId = askerOf(question);
      const fromStore = askerQuestions({ questions: answerable, askerId });
      const group = fromStore.some((candidate) => candidate.id === question.id)
        ? fromStore
        : [...fromStore, question];
      if (!isGroupStaged({ group, staged: nowStaged })) {
        return;
      }
      const pairs = group
        .map((candidate) => ({
          id: candidate.id,
          text: candidate.text,
          answer: deriveDraftAnswer(drafts[candidate.id]),
        }))
        .filter((pair) => pair.answer.length > 0);
      const requests = delegateRequestsFor({ questions: group, drafts });
      if (requests.length > 0) {
        const outcomes = await spawnQuestionDelegates({ sessionId, requests });
        for (const outcome of outcomes) {
          if (outcome.kind === 'spawned' || outcome.kind === 'already-running') {
            clearDraft(outcome.questionId);
            continue;
          }
          unstageAnswer(outcome.questionId);
        }
      }
      try {
        for (const pair of pairs) {
          answerFiles.stage({
            questionId: pair.id,
            inputs: await toAttachmentInputs(answerDraftFiles.of({ questionId: pair.id })),
          });
        }
        await answerOpenQuestions(sessionId, pairs, askerId, onPersisted);
      } catch (cause) {
        if (cause instanceof QuestionNotAskedError) {
          for (const pair of pairs) {
            clearDraft(pair.id);
            answerDraftFiles.clear({ questionId: pair.id });
            noteAnswerLost({ ownText: pair.answer });
          }
          return;
        }
        if (!(cause instanceof OpenQuestionDeliveryError)) {
          unstageAnswer(question.id);
          void reportError({
            recovery: CHECK_STATE,
            title: "Couldn't send your answers",
            error: cause,
            sessionId,
          });
          return;
        }
        for (const pair of pairs) {
          clearDraft(pair.id);
          answerDraftFiles.clear({ questionId: pair.id });
        }
        return;
      }
      for (const pair of pairs) {
        answerDraftFiles.clear({ questionId: pair.id });
      }
      flashAnswered(pairs.map((pair) => pair.id));
    },
    [
      agents,
      answerOpenQuestions,
      clearDraft,
      flashAnswered,
      noteAnswerLost,
      onPersisted,
      reportError,
      sessionId,
      spawnQuestionDelegates,
      stageAnswer,
      unstageAnswer,
    ],
  );

  return { answer, undo: unstageAnswer };
};
