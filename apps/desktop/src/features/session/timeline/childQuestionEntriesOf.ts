import type { OpenQuestion } from '@goodboy/types';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import type { TimelineQuestionEntry } from './buildTimelineGroups';

type Params = {
  readonly views: ReadonlyArray<AutoTreeView>;
  readonly questions: ReadonlyArray<OpenQuestion>;
};

export const childQuestionEntriesOf = ({
  views,
  questions,
}: Params): ReadonlyArray<TimelineQuestionEntry> => {
  const childIds = new Set(
    views.flatMap((view) => view.delegations.map((delegation) => delegation.childAgentId)),
  );
  return questions
    .filter(
      (question) =>
        question.status === 'open' &&
        question.createdByAgentId !== undefined &&
        childIds.has(question.createdByAgentId),
    )
    .map((question): TimelineQuestionEntry => ({
      kind: 'question',
      id: `question:${question.id}`,
      at: question.createdAt,
      questions: [question],
      lane: null,
    }));
};
