import { Button } from '@goodboy/ui';
import type { OpenQuestionId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { openQuestion } from '../../../../session/openQuestion';

type Props = {
  readonly sessionId: SessionId;
  readonly agentName: string;
  readonly questionId: OpenQuestionId;
  readonly count: number;
};

export const OtherAgentQuestionButton = ({ sessionId, agentName, questionId, count }: Props) => {
  const navigate = useAppStore((s) => s.navigate);
  const requestQuestionFocus = useAppStore((s) => s.requestQuestionFocus);
  return (
    <div className="flex shrink-0 justify-center py-2">
      <Button
        variant="secondary"
        size="sm"
        onClick={() => {
          openQuestion({ state: { navigate, requestQuestionFocus }, sessionId, questionId });
        }}
      >
        {count} {count === 1 ? 'open question' : 'open questions'} from {agentName}
      </Button>
    </div>
  );
};
