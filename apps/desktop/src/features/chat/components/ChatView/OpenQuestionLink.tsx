import { Button } from '@goodboy/ui';
import type { OpenQuestion, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { actionButtonLookOf } from '../../../actions/actionButtonLookOf';
import { openQuestion } from '../../../session/openQuestion';

type Props = {
  readonly question: OpenQuestion;
  readonly sessionId: SessionId;
};

const ANSWER = 'Answer';

export const OpenQuestionLink = ({ question, sessionId }: Props) => {
  const navigate = useAppStore((state) => state.navigate);
  const look = actionButtonLookOf({ verb: ANSWER, variant: 'quiet' });
  return (
    <div
      data-oq-anchor={question.id}
      data-open-question-link={question.id}
      className="flex min-w-0 items-center gap-3 rounded-lg bg-subtle px-3 py-2"
    >
      <span className="min-w-0 flex-1 truncate text-body text-foreground">{question.text}</span>
      <Button
        size="sm"
        variant={look.variant}
        intent={look.intent}
        className="shrink-0"
        onClick={() => openQuestion({ state: { navigate }, sessionId, questionId: question.id })}
      >
        {ANSWER}
      </Button>
    </div>
  );
};
