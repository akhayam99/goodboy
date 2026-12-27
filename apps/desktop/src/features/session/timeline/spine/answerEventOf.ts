import type { TimelineQuestionEntry } from '../buildTimelineGroups';
import type { SpineEvent } from '../sessionSpineTypes';
import { spineEventOf } from './spineEventOf';

type Params = {
  readonly runId: string;
  readonly entry: TimelineQuestionEntry;
};

export const answerEventOf = ({ runId, entry }: Params): SpineEvent => {
  const isDismissed = entry.questions.every((question) => question.status === 'dismissed');
  const text = entry.questions[0]?.text ?? '';
  const answer = entry.questions[0]?.userAnswer?.trim() ?? '';
  return spineEventOf({
    id: `${runId}:${entry.id}`,
    atMs: Date.parse(entry.at),
    parts: [{ kind: 'text', text: `You ${isDismissed ? 'dismissed' : 'answered'}: ${text}` }],
    ...(isDismissed || answer === '' ? {} : { details: [answer] }),
  });
};
