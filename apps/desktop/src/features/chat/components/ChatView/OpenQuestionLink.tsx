import { Button } from '@goodboy/ui';
import type { Agent, OpenQuestion, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { sessionById } from '../../../../store/slices/sessions/sessionIndex';
import { actionButtonLookOf } from '../../../actions/actionButtonLookOf';
import { liveQuestionDelegate } from '../../../context/questionDelegate';
import { openQuestion } from '../../../session/openQuestion';

type Props = {
  readonly question: OpenQuestion;
  readonly sessionId: SessionId;
};

const ANSWER = 'Answer';

const OPEN_QUESTION = 'Open question';

const HANDED_OFF = 'Handed off';

const NO_AGENTS: ReadonlyArray<Agent> = [];

export const OpenQuestionLink = ({ question, sessionId }: Props) => {
  const navigate = useAppStore((state) => state.navigate);
  const requestQuestionFocus = useAppStore((state) => state.requestQuestionFocus);
  const agents = useAppStore((state) => state.sessionPhaseRuns?.[sessionId] ?? NO_AGENTS);
  const isArchived = useAppStore(
    (state) => sessionById(state.sessions, sessionId)?.archivedAt != null,
  );
  const isHandedOff = liveQuestionDelegate({ agents, questionId: question.id }) !== null;
  const verb = isHandedOff ? OPEN_QUESTION : ANSWER;
  const look = actionButtonLookOf({ verb, variant: 'quiet' });
  return (
    <div
      data-oq-anchor={question.id}
      data-open-question-link={question.id}
      className="flex min-w-0 items-center gap-3 rounded-lg bg-subtle px-3 py-2"
    >
      <span className="min-w-0 flex-1 truncate text-body text-foreground">{question.text}</span>
      {isHandedOff && (
        <span className="shrink-0 text-meta text-muted-foreground">{HANDED_OFF}</span>
      )}
      {isArchived ? null : (
        <Button
          size="sm"
          variant={look.variant}
          intent={look.intent}
          className="shrink-0"
          onClick={() =>
            openQuestion({
              state: { navigate, requestQuestionFocus },
              sessionId,
              questionId: question.id,
            })
          }
        >
          {verb}
        </Button>
      )}
    </div>
  );
};
