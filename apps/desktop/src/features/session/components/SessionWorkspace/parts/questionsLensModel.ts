import type { Agent, OpenQuestion, OpenQuestionId } from '@goodboy/types';
import { partitionDelegatedQuestions } from '../../../../context/questionDelegate';
import { questionParts } from '../../../../context/questionParts';

type QuestionRowKind = 'waiting' | 'delegated' | 'sending' | 'answered';

export type QuestionRow = {
  readonly question: OpenQuestion;
  readonly kind: QuestionRowKind;
};

export type QuestionsLensModel = {
  readonly waiting: ReadonlyArray<QuestionRow>;
  readonly delegated: ReadonlyArray<QuestionRow>;
  readonly recent: ReadonlyArray<QuestionRow>;
  readonly answered: ReadonlyArray<QuestionRow>;
  readonly answerable: ReadonlyArray<OpenQuestion>;
  readonly blockingCount: number;
};

type Params = {
  readonly open: ReadonlyArray<OpenQuestion>;
  readonly answered: ReadonlyArray<OpenQuestion>;
  readonly agents: ReadonlyArray<Agent>;
  readonly heldIds: ReadonlyArray<OpenQuestionId>;
};

const newestAnsweredFirst = (first: OpenQuestion, second: OpenQuestion): number =>
  (second.answeredAt ?? second.createdAt).localeCompare(first.answeredAt ?? first.createdAt);

type PairParams = {
  readonly first: OpenQuestion;
  readonly second: OpenQuestion;
};

const blockingThenOldest = ({ first, second }: PairParams): number => {
  if (first.isBlocking !== second.isBlocking) {
    return first.isBlocking ? -1 : 1;
  }
  return first.createdAt.localeCompare(second.createdAt);
};

export const buildQuestionsLens = ({
  open,
  answered,
  agents,
  heldIds,
}: Params): QuestionsLensModel => {
  const partition = partitionDelegatedQuestions({ questions: open, agents });
  const waiting = partition.answerable
    .filter((question) => !heldIds.includes(question.id))
    .sort((first, second) => blockingThenOldest({ first, second }));
  const sendingRows = partition.answerable
    .filter((question) => heldIds.includes(question.id))
    .map((question): QuestionRow => ({ question, kind: 'sending' }));

  return {
    waiting: waiting.map((question) => ({ question, kind: 'waiting' })),
    delegated: [...partition.waiting]
      .sort((first, second) => blockingThenOldest({ first, second }))
      .map((question) => ({ question, kind: 'delegated' })),
    recent: sendingRows,
    answered: [...answered]
      .sort(newestAnsweredFirst)
      .map((question) => ({ question, kind: 'answered' })),
    answerable: partition.answerable,
    blockingCount: waiting.filter((question) => question.isBlocking).length,
  };
};

type RowParams = {
  readonly row: QuestionRow;
};

export const questionRowTitle = ({ row }: RowParams): string =>
  questionParts({ text: row.question.text }).title;

type ModelParams = {
  readonly model: QuestionsLensModel;
};

export type QuestionGroups = {
  readonly waiting: ReadonlyArray<QuestionRow>;
  readonly answered: ReadonlyArray<QuestionRow>;
};

export const questionGroupsOf = ({ model }: ModelParams): QuestionGroups => ({
  waiting: [...model.waiting, ...model.delegated],
  answered: [...model.recent, ...model.answered],
});
