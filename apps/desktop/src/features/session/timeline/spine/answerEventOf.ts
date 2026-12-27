import type { TimelineQuestionEntry } from '../buildTimelineGroups';
import type { SpineEvent } from '../sessionSpineTypes';
import { spineEventOf } from './spineEventOf';

type Params = {
  readonly runId: string;
  readonly entry: TimelineQuestionEntry;
};

export const answerEventOf = ({ runId, entry }: Params): SpineEvent => {
  const isDismissed = entry.questions.every((question) => question.status === 'dismissed');
  const [question] = entry.questions;
  const text = question?.text ?? '';
  const answer = question?.userAnswer?.trim() ?? '';
  return spineEventOf({
    id: `${runId}:${entry.id}`,
    atMs: Date.parse(entry.at),
    ownerAgentId: question?.createdByAgentId ?? null,
    ownerAtMs: Date.parse(question?.createdAt ?? entry.at),
    parts: [{ kind: 'text', text: `You ${isDismissed ? 'dismissed' : 'answered'}: ${text}` }],
    ...(isDismissed || answer === '' ? {} : { details: [answer] }),
  });
};
