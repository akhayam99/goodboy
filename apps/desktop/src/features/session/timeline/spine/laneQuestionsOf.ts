import type { TimelineQuestionEntry } from '../buildTimelineGroups';
import type { SpineEvent } from '../sessionSpineTypes';
import { agentPartOfId } from './agentPartOfId';
import type { SpineContext } from './spineContext';
import { spineEventOf } from './spineEventOf';

type Params = {
  readonly runId: string;
  readonly questions: ReadonlyArray<TimelineQuestionEntry>;
  readonly events: ReadonlyArray<SpineEvent>;
  readonly context: SpineContext;
};

type OpenParams = {
  readonly entry: TimelineQuestionEntry;
};

const isQuestionOpen = ({ entry }: OpenParams): boolean =>
  entry.questions.some((question) => question.status === 'open');

const askerOf = ({ entry }: OpenParams): string | null =>
  entry.questions.find((question) => question.createdByAgentId !== undefined)?.createdByAgentId ??
  null;

export const laneQuestionsOf = ({
  runId,
  questions,
  events,
  context,
}: Params): ReadonlyArray<SpineEvent> => {
  const used = new Set<string>();
  const attached = events.map((event) => {
    if (!event.isAsk) {
      return event;
    }
    const match =
      questions.find(
        (entry) =>
          !used.has(entry.id) &&
          isQuestionOpen({ entry }) &&
          event.subjectAgentId !== null &&
          askerOf({ entry }) === event.subjectAgentId,
      ) ?? questions.find((entry) => !used.has(entry.id) && isQuestionOpen({ entry }));
    if (match === undefined) {
      return event;
    }
    used.add(match.id);
    return { ...event, answer: match };
  });
  const rest = questions.flatMap((entry): ReadonlyArray<SpineEvent> => {
    if (used.has(entry.id)) {
      return [];
    }
    const text = entry.questions[0]?.text ?? '';
    const asker = askerOf({ entry });
    const part =
      asker === null ? null : agentPartOfId({ agentId: asker, context, isSubject: true });
    if (isQuestionOpen({ entry })) {
      return [
        spineEventOf({
          id: `${runId}:${entry.id}`,
          atMs: Date.parse(entry.at),
          tone: 'warn',
          parts: [
            ...(part === null ? [] : [part]),
            { kind: 'text', text: `${part === null ? 'Asked' : ' asked'} you: ${text}` },
          ],
          answer: entry,
          isAsk: true,
        }),
      ];
    }
    const isDismissed = entry.questions.every((question) => question.status === 'dismissed');
    return [
      spineEventOf({
        id: `${runId}:${entry.id}`,
        atMs: Date.parse(entry.at),
        parts: [{ kind: 'text', text: `You ${isDismissed ? 'dismissed' : 'answered'}: ${text}` }],
      }),
    ];
  });
  return [...attached, ...rest];
};
